"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, gte, count } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireActiveTeam, requireHackathonAccess, canEditHackathon, canManage, teamMembersOf } from "@/lib/team";
import { audit, rateLimit, appUrl } from "@/lib/server-utils";
import { ensureRegistrations } from "@/lib/registrations";
import { notify, getPrefs } from "@/lib/notify";
import { normalizeUrl, fmt, countdown } from "@/lib/utils";
import { parseLocal, REG_STATUS, regStats } from "@/lib/domain";
import { storeAttachment } from "@/lib/attachments";
import { hackathonSchema, registrationSchema, resourceSchema, eventSchema, formObject, zodErrors, type ActionState } from "@/lib/validation";

const DATE_KEYS = [
  "registrationOpensAt",
  "registrationDeadline",
  "ideaDeadline",
  "devStartAt",
  "startAt",
  "endAt",
  "submissionDeadline",
  "resultsAt",
] as const;

function toRow(data: ReturnType<typeof hackathonSchema.parse>, tz: string) {
  const { allowDuplicate: _ignored, ...rest } = data;
  void _ignored;
  const dates = Object.fromEntries(DATE_KEYS.map((k) => [k, parseLocal(rest[k], tz)])) as Record<(typeof DATE_KEYS)[number], Date | null>;
  return {
    ...rest,
    ...dates,
    normalizedUrl: normalizeUrl(rest.registrationUrl ?? rest.websiteUrl),
  };
}

async function findDuplicate(teamId: string, normalized: string | null, excludeId?: string) {
  if (!normalized) return null;
  const db = await getDb();
  const [dupe] = await db
    .select({ id: schema.hackathons.id, name: schema.hackathons.name })
    .from(schema.hackathons)
    .where(and(eq(schema.hackathons.teamId, teamId), eq(schema.hackathons.normalizedUrl, normalized)))
    .limit(1);
  return dupe && dupe.id !== excludeId ? dupe : null;
}

export async function createHackathon(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireActiveTeam();
  const parsed = hackathonSchema.safeParse(formObject(fd));
  // Echo the submitted values back on any failure: React resets an uncontrolled
  // <form action> once the action resolves, so without this a typo wipes the form.
  const submitted = { values: formObject(fd) };
  if (!parsed.success) return { ...zodErrors(parsed.error), data: submitted };
  const row = toRow(parsed.data, ctx.user.timezone);
  // App-level dedupe stays the default guard, but the user can deliberately add a
  // second entry (e.g. another round of an annual event sharing a registration URL).
  if (!parsed.data.allowDuplicate) {
    const dupe = await findDuplicate(ctx.team.id, row.normalizedUrl);
    if (dupe) {
      return {
        ok: false,
        error: `Your team already tracks this hackathon as “${dupe.name}”.`,
        data: { duplicateId: dupe.id, ...submitted },
        fieldErrors: { registrationUrl: "This link is already in your workspace." },
      };
    }
  }
  const db = await getDb();
  const h = await db.transaction(async (tx) => {
    const [h] = await tx
      .insert(schema.hackathons)
      .values({ ...row, teamId: ctx.team.id, createdBy: ctx.user.id })
      .returning({ id: schema.hackathons.id, name: schema.hackathons.name });
    const members = await tx.select({ userId: schema.teamMembers.userId }).from(schema.teamMembers).where(eq(schema.teamMembers.teamId, ctx.team.id));
    await tx.insert(schema.registrations).values(members.map((m) => ({ hackathonId: h.id, userId: m.userId })));
    await tx.insert(schema.projects).values({ hackathonId: h.id });
    await tx.insert(schema.submissions).values({ hackathonId: h.id });
    if (row.teamInviteCode) {
      await tx.insert(schema.resources).values({
        teamId: ctx.team.id,
        hackathonId: h.id,
        kind: "team_code",
        label: `${h.name} team code`,
        value: row.teamInviteCode,
        url: row.teamRegistrationUrl,
        createdBy: ctx.user.id,
      });
    }
    return h;
  });
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "hackathon.create", entityType: "hackathon", entityId: h.id });

  // let teammates know a new hackathon needs their registration
  const members = await teamMembersOf(ctx.team.id);
  for (const m of members) {
    if (m.id === ctx.user.id) continue;
    await notify({
      to: m,
      teamId: ctx.team.id,
      hackathonId: h.id,
      type: "hackathon_added",
      title: `${ctx.user.name} added ${h.name}`,
      body: row.registrationDeadline ? `Registration closes ${fmt(row.registrationDeadline, m.timezone)}.` : "Open it to update your registration status.",
      link: `/hackathons/${h.id}`,
      emailAllowed: false,
    });
  }
  revalidatePath("/", "layout");
  redirect(`/hackathons/${h.id}?created=1`);
}

export async function updateHackathon(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("id"));
  const ctx = await requireHackathonAccess(id);
  if (!canEditHackathon(ctx, ctx.hackathon.createdBy)) return { ok: false, error: "Only the creator or a team admin can edit this hackathon." };
  const parsed = hackathonSchema.safeParse(formObject(fd));
  // Same echo as createHackathon — a failed save must not wipe the form.
  const submitted = { values: formObject(fd) };
  if (!parsed.success) return { ...zodErrors(parsed.error), data: submitted };
  const row = toRow(parsed.data, ctx.user.timezone);
  const dupe = await findDuplicate(ctx.team.id, row.normalizedUrl, id);
  if (dupe) return { ok: false, error: `Another hackathon (“${dupe.name}”) already uses this link.`, data: submitted, fieldErrors: { registrationUrl: "Duplicate link" } };
  const db = await getDb();
  await db.update(schema.hackathons).set({ ...row, updatedAt: new Date() }).where(eq(schema.hackathons.id, id));
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "hackathon.update", entityType: "hackathon", entityId: id });
  revalidatePath("/", "layout");
  redirect(`/hackathons/${id}`);
}

export async function setHackathonStatus(fd: FormData) {
  const id = String(fd.get("id"));
  const status = String(fd.get("status")) as typeof schema.hackathons.$inferSelect.status;
  const ctx = await requireHackathonAccess(id);
  if (!canEditHackathon(ctx, ctx.hackathon.createdBy)) return;
  if (!schema.hackathonStatus.enumValues.includes(status)) return;
  const db = await getDb();
  await db.update(schema.hackathons).set({ status, updatedAt: new Date() }).where(eq(schema.hackathons.id, id));
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "hackathon.status", entityType: "hackathon", entityId: id, meta: { status } });
  revalidatePath("/", "layout");
}

export async function deleteHackathon(fd: FormData) {
  const id = String(fd.get("id"));
  const ctx = await requireHackathonAccess(id);
  if (!canManage(ctx.role) && ctx.hackathon.createdBy !== ctx.user.id) redirect(`/hackathons/${id}?error=forbidden`);
  const db = await getDb();
  await db.delete(schema.hackathons).where(eq(schema.hackathons.id, id));
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "hackathon.delete", entityType: "hackathon", entityId: id, meta: { name: ctx.hackathon.name } });
  revalidatePath("/", "layout");
  redirect("/hackathons");
}

/** Each member updates only their own registration row. */
export async function updateMyRegistration(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const parsed = registrationSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const db = await getDb();
  await ensureRegistrations(hackathonId, ctx.team.id);
  const confirmedAt = d.status === "registered" ? (parseLocal(d.confirmedAt, ctx.user.timezone) ?? new Date()) : null;

  // optional proof upload
  let attachmentId: string | undefined;
  const file = fd.get("proof");
  if (file instanceof File && file.size > 0) {
    const res = await storeAttachment(file, ctx.team.id, ctx.user.id, "registration", hackathonId);
    if ("error" in res) return { ok: false, fieldErrors: { proof: res.error } };
    attachmentId = res.id;
  }

  await db
    .update(schema.registrations)
    .set({
      status: d.status,
      registrationRef: d.registrationRef,
      notes: d.notes,
      confirmedAt,
      ...(attachmentId ? { attachmentId } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(schema.registrations.hackathonId, hackathonId), eq(schema.registrations.userId, ctx.user.id)));
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "registration.update", entityType: "hackathon", entityId: hackathonId, meta: { status: d.status } });

  // Team just became fully registered → tell everyone once
  const regs = await db.select().from(schema.registrations).where(eq(schema.registrations.hackathonId, hackathonId));
  const stats = regStats(regs);
  if (stats.complete && d.status === "registered") {
    const [{ n }] = await db
      .select({ n: count() })
      .from(schema.notifications)
      .where(and(eq(schema.notifications.hackathonId, hackathonId), eq(schema.notifications.type, "team_fully_registered"), gte(schema.notifications.createdAt, new Date(Date.now() - 864e5))));
    if (n === 0) {
      for (const m of await teamMembersOf(ctx.team.id)) {
        await notify({
          to: m,
          teamId: ctx.team.id,
          hackathonId,
          type: "team_fully_registered",
          title: `Everyone is registered for ${ctx.hackathon.name}`,
          body: `${stats.registered}/${stats.total} participating members confirmed.`,
          link: `/hackathons/${hackathonId}`,
          emailAllowed: false,
        });
      }
    }
    if (ctx.hackathon.status === "interested" || ctx.hackathon.status === "applying") {
      await db.update(schema.hackathons).set({ status: "registered" }).where(eq(schema.hackathons.id, hackathonId));
    }
  }
  revalidatePath("/", "layout");
  return { ok: true, message: `Saved — you're marked “${REG_STATUS[d.status]}”.` };
}

/** "Nudge": a teammate sends a reminder to someone who hasn't registered. Rate-limited per sender+target. */
export async function nudgeMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const targetId = String(fd.get("userId"));
  const ctx = await requireHackathonAccess(hackathonId);
  if (targetId === ctx.user.id) return { ok: false, error: "You can't nudge yourself." };
  const members = await teamMembersOf(ctx.team.id);
  const target = members.find((m) => m.id === targetId);
  if (!target) return { ok: false, error: "That person isn't on this team." };
  const rl = rateLimit(`nudge:${ctx.user.id}:${targetId}:${hackathonId}`, 1, 6 * 36e5);
  if (!rl.ok) return { ok: false, error: `You already nudged ${target.name}. You can nudge again in ${Math.ceil(rl.retryInSec / 3600)}h.` };
  const db = await getDb();
  const [reg] = await db
    .select()
    .from(schema.registrations)
    .where(and(eq(schema.registrations.hackathonId, hackathonId), eq(schema.registrations.userId, targetId)));
  if (reg?.status === "registered") return { ok: false, error: `${target.name} is already registered.` };
  const h = ctx.hackathon;
  const prefs = await getPrefs(targetId);
  const day = new Date().toISOString().slice(0, 13);
  await notify({
    to: target,
    teamId: ctx.team.id,
    hackathonId,
    type: "nudge",
    title: `${ctx.user.name} is waiting on your registration for ${h.name}`,
    body: h.registrationDeadline ? `Registration closes in ${countdown(h.registrationDeadline)}.` : "Register and mark yourself as registered.",
    link: `/hackathons/${hackathonId}`,
    emailAllowed: prefs.emailEnabled && prefs.teamReminders && prefs.registrationReminders,
    dedupeKey: `nudge:${hackathonId}:${ctx.user.id}:${targetId}:${day}`,
    email: {
      subject: `${ctx.user.name} needs you to register for ${h.name}`,
      heading: `${ctx.user.name} sent you a reminder`,
      intro: `Your team is tracking ${h.name}, and your registration is still pending.`,
      rows: [
        ["Hackathon", h.name],
        ["Deadline", h.registrationDeadline ? fmt(h.registrationDeadline, target.timezone, "EEE d MMM yyyy, HH:mm (zzz)") : "Not set"],
        ["Your status", REG_STATUS[reg?.status ?? "not_started"]],
      ],
      cta: { label: "Open registration checklist", href: appUrl(`/hackathons/${hackathonId}`) },
    },
  });
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "nudge.sent", entityType: "user", entityId: targetId, meta: { hackathonId } });
  return { ok: true, message: `Reminder sent to ${target.name}.` };
}

/* ───── resources ───── */

export async function createResource(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireActiveTeam();
  const parsed = resourceSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const db = await getDb();
  if (parsed.data.hackathonId) {
    const [h] = await db.select({ teamId: schema.hackathons.teamId }).from(schema.hackathons).where(eq(schema.hackathons.id, parsed.data.hackathonId));
    if (!h || h.teamId !== ctx.team.id) return { ok: false, error: "Unknown hackathon." };
  }
  const [r] = await db.insert(schema.resources).values({ ...parsed.data, teamId: ctx.team.id, createdBy: ctx.user.id }).returning({ id: schema.resources.id });
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    const res = await storeAttachment(file, ctx.team.id, ctx.user.id, "resource", r.id);
    if ("error" in res) {
      await db.delete(schema.resources).where(eq(schema.resources.id, r.id));
      return { ok: false, fieldErrors: { file: res.error } };
    }
    await db.update(schema.resources).set({ attachmentId: res.id }).where(eq(schema.resources.id, r.id));
  }
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "resource.create", entityType: "resource", entityId: r.id });
  revalidatePath("/", "layout");
  return { ok: true, message: "Resource saved." };
}

export async function deleteResource(fd: FormData) {
  const id = String(fd.get("id"));
  const ctx = await requireActiveTeam();
  const db = await getDb();
  const [r] = await db.select().from(schema.resources).where(eq(schema.resources.id, id));
  if (!r || r.teamId !== ctx.team.id) return;
  if (r.createdBy !== ctx.user.id && !canManage(ctx.role)) return;
  await db.delete(schema.resources).where(eq(schema.resources.id, id));
  if (r.attachmentId) await db.delete(schema.attachments).where(eq(schema.attachments.id, r.attachmentId));
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "resource.delete", entityType: "resource", entityId: id });
  revalidatePath("/", "layout");
}

/* ───── team events (meetings/milestones) ───── */

export async function createEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireActiveTeam();
  const parsed = eventSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const startsAt = parseLocal(parsed.data.startsAt, ctx.user.timezone);
  if (!startsAt) return { ok: false, fieldErrors: { startsAt: "Pick a valid date and time" } };
  const endsAt = parseLocal(parsed.data.endsAt, ctx.user.timezone);
  if (endsAt && endsAt <= startsAt) return { ok: false, fieldErrors: { endsAt: "End time must be after the start" } };
  const db = await getDb();
  if (parsed.data.hackathonId) {
    const [h] = await db.select({ teamId: schema.hackathons.teamId }).from(schema.hackathons).where(eq(schema.hackathons.id, parsed.data.hackathonId));
    if (!h || h.teamId !== ctx.team.id) return { ok: false, error: "Unknown hackathon." };
  }
  await db.insert(schema.teamEvents).values({ ...parsed.data, startsAt, endsAt, teamId: ctx.team.id, createdBy: ctx.user.id });
  revalidatePath("/calendar");
  return { ok: true, message: "Added to the team calendar." };
}

export async function deleteEvent(fd: FormData) {
  const id = String(fd.get("id"));
  const ctx = await requireActiveTeam();
  const db = await getDb();
  await db.delete(schema.teamEvents).where(and(eq(schema.teamEvents.id, id), eq(schema.teamEvents.teamId, ctx.team.id)));
  revalidatePath("/calendar");
}
