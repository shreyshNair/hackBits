import "server-only";
import { and, eq, gte, inArray, isNotNull, lte, ne, notInArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { notify, DEFAULT_PREFS, type Recipient, type Prefs } from "./notify";
import { retryFailedEmails } from "./email";
import { appUrl } from "./server-utils";
import { fmt, countdown } from "./utils";
import { REG_STATUS, regStats } from "./domain";
import { ensureRegistrations } from "./registrations";

/**
 * The reminder engine. Runs from cron (no browser needed) and is idempotent:
 * each reminder is identified by a key such as `reg:<hackathon>:<user>:3d` that is *claimed*
 * in reminder_log with INSERT … ON CONFLICT DO NOTHING before anything is sent. A second run —
 * or two overlapping runs — can never send the same reminder twice.
 *
 * Tiering: for a deadline we only ever send the *tightest* threshold already crossed
 * (a hackathon added 2 days before its deadline gets one "3d" reminder, never 7d and 3d at once).
 */

type PrefsLite = Omit<Prefs, "userId" | "updatedAt">;
type Member = Recipient & { prefs: PrefsLite };

export type RunSummary = {
  at: string;
  hackathonsChecked: number;
  sent: { key: string; to: string; type: string }[];
  emailsRetried: number;
};

const HOUR = 36e5;
const DAY = 864e5;

function tierFor(deadline: Date, now: Date, prefs: PrefsLite): string | null {
  const left = deadline.getTime() - now.getTime();
  if (left <= 0) return null;
  const tiers: { label: string; ms: number }[] = prefs.reminderDays.map((d) => ({ label: `${d}d`, ms: d * DAY }));
  if (prefs.finalReminderHours > 0) tiers.push({ label: `final${prefs.finalReminderHours}h`, ms: prefs.finalReminderHours * HOUR });
  const crossed = tiers.filter((t) => left <= t.ms).sort((a, b) => a.ms - b.ms);
  return crossed[0]?.label ?? null;
}

async function claim(key: string, userId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db.insert(schema.reminderLog).values({ key, userId }).onConflictDoNothing().returning({ key: schema.reminderLog.key });
  return rows.length > 0;
}

export async function runReminders(now = new Date()): Promise<RunSummary> {
  const db = await getDb();
  const summary: RunSummary = { at: now.toISOString(), hackathonsChecked: 0, sent: [], emailsRetried: 0 };
  const horizon = new Date(now.getTime() + 61 * DAY);
  const inWindow = (c: typeof schema.hackathons.registrationDeadline) => and(gte(c, new Date(now.getTime() - DAY)), lte(c, horizon));

  const hacks = await db
    .select()
    .from(schema.hackathons)
    .where(
      and(
        notInArray(schema.hackathons.status, ["completed", "withdrawn"]),
        or(
          inWindow(schema.hackathons.registrationDeadline),
          inWindow(schema.hackathons.ideaDeadline),
          inWindow(schema.hackathons.submissionDeadline),
          inWindow(schema.hackathons.startAt),
          inWindow(schema.hackathons.resultsAt),
        ),
      ),
    );
  summary.hackathonsChecked = hacks.length;

  // members + prefs per team, loaded once
  const teamIds = [...new Set(hacks.map((h) => h.teamId))];
  const memberRows = teamIds.length
    ? await db
        .select({
          teamId: schema.teamMembers.teamId,
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          timezone: schema.users.timezone,
          prefs: schema.notificationPreferences,
        })
        .from(schema.teamMembers)
        .innerJoin(schema.users, eq(schema.users.id, schema.teamMembers.userId))
        .leftJoin(schema.notificationPreferences, eq(schema.notificationPreferences.userId, schema.users.id))
        .where(inArray(schema.teamMembers.teamId, teamIds))
    : [];
  const membersByTeam = new Map<string, Member[]>();
  for (const r of memberRows) {
    const list = membersByTeam.get(r.teamId) ?? [];
    list.push({ id: r.id, email: r.email, name: r.name, timezone: r.timezone, prefs: r.prefs ?? DEFAULT_PREFS });
    membersByTeam.set(r.teamId, list);
  }

  const record = (key: string, to: Member, type: string) => summary.sent.push({ key, to: to.email, type });

  for (const h of hacks) {
    const members = membersByTeam.get(h.teamId) ?? [];
    await ensureRegistrations(h.id, h.teamId);
    const regs = await db.select().from(schema.registrations).where(eq(schema.registrations.hackathonId, h.id));
    const regOf = new Map(regs.map((r) => [r.userId, r]));
    const participants = members.filter((m) => regOf.get(m.id)?.status !== "not_participating");
    const link = appUrl(`/hackathons/${h.id}`);
    const stats = regStats(regs);

    /* A. registration */
    if (h.registrationDeadline && !stats.complete) {
      const pending = participants.filter((m) => regOf.get(m.id)?.status !== "registered");
      const registered = participants.filter((m) => regOf.get(m.id)?.status === "registered");
      const pendingNames = pending.map((m) => m.name);

      for (const m of pending) {
        if (!m.prefs.registrationReminders) continue;
        const tier = tierFor(h.registrationDeadline, now, m.prefs);
        if (!tier) continue;
        const key = `reg:${h.id}:${m.id}:${tier}`;
        if (!(await claim(key, m.id))) continue;
        const status = REG_STATUS[regOf.get(m.id)?.status ?? "not_started"];
        const due = fmt(h.registrationDeadline, m.timezone, "EEE d MMM yyyy, HH:mm (zzz)");
        await notify({
          to: m,
          teamId: h.teamId,
          hackathonId: h.id,
          type: "registration_reminder",
          title: `Register for ${h.name} — closes in ${countdown(h.registrationDeadline, now)}`,
          body: `Your status: ${status}. ${stats.registered}/${stats.total} teammates registered.`,
          link: `/hackathons/${h.id}`,
          emailAllowed: m.prefs.emailEnabled,
          dedupeKey: key,
          email: {
            subject: `Action needed: register for ${h.name} (closes ${fmt(h.registrationDeadline, m.timezone, "d MMM")})`,
            heading: `You haven't registered for ${h.name} yet`,
            intro: `Registration closes in ${countdown(h.registrationDeadline, now)}. Your team can't be fully registered until you are.`,
            rows: [
              ["Hackathon", h.name],
              ["Deadline", due],
              ["Your status", status],
              ["Team progress", `${stats.registered} of ${stats.total} registered`],
              ["Pending action", "Register, then mark yourself Registered in hackBits"],
              ...(h.teamName ? ([["Team name", h.teamName]] as [string, string][]) : []),
            ],
            list: registered.length ? { title: "Already registered", items: registered.map((r) => r.name) } : undefined,
            cta: { label: "Open registration checklist", href: link },
          },
        });
        record(key, m, "registration");
      }

      // tell registered teammates who is still pending (in-app every tier; email inside the last 24h)
      if (pending.length) {
        for (const m of registered) {
          if (!m.prefs.teamReminders) continue;
          const tier = tierFor(h.registrationDeadline, now, m.prefs);
          if (!tier) continue;
          const key = `regteam:${h.id}:${m.id}:${tier}`;
          if (!(await claim(key, m.id))) continue;
          const lastDay = h.registrationDeadline.getTime() - now.getTime() <= DAY;
          await notify({
            to: m,
            teamId: h.teamId,
            hackathonId: h.id,
            type: "team_pending_registration",
            title: `${h.name}: waiting on ${pendingNames.join(", ")}`,
            body: `${stats.registered}/${stats.total} registered. Registration closes in ${countdown(h.registrationDeadline, now)}.`,
            link: `/hackathons/${h.id}`,
            emailAllowed: m.prefs.emailEnabled && lastDay,
            dedupeKey: key,
            email: {
              subject: `${h.name}: ${pending.length} teammate${pending.length > 1 ? "s" : ""} still not registered`,
              heading: `Your team isn't fully registered for ${h.name}`,
              intro: `You're registered, but ${pendingNames.join(", ")} ${pending.length > 1 ? "are" : "is"} not. They've been reminded too.`,
              rows: [
                ["Deadline", fmt(h.registrationDeadline, m.timezone, "EEE d MMM yyyy, HH:mm (zzz)")],
                ["Team progress", `${stats.registered} of ${stats.total} registered`],
              ],
              list: { title: "Still pending", items: pending.map((p) => `${p.name} — ${REG_STATUS[regOf.get(p.id)?.status ?? "not_started"]}`) },
              cta: { label: "Open hackathon", href: link },
            },
          });
          record(key, m, "team_registration");
        }
      }
    }

    /* B. submission */
    if (h.submissionDeadline) {
      const [sub] = await db.select().from(schema.submissions).where(eq(schema.submissions.hackathonId, h.id)).limit(1);
      if (sub?.status !== "submitted") {
        const items = await db.select().from(schema.submissionItems).where(eq(schema.submissionItems.hackathonId, h.id));
        const openItems = items.filter((i) => !i.done);
        const openTasks = await db
          .select({ title: schema.tasks.title, assigneeId: schema.tasks.assigneeId })
          .from(schema.tasks)
          .innerJoin(schema.projects, eq(schema.projects.id, schema.tasks.projectId))
          .where(and(eq(schema.projects.hackathonId, h.id), ne(schema.tasks.status, "done")));
        for (const m of participants) {
          if (!m.prefs.submissionReminders) continue;
          const tier = tierFor(h.submissionDeadline, now, m.prefs);
          if (!tier) continue;
          const key = `sub:${h.id}:${m.id}:${tier}`;
          if (!(await claim(key, m.id))) continue;
          const mine = [
            ...openItems.filter((i) => i.assigneeId === m.id).map((i) => `Deliverable: ${i.title}`),
            ...openTasks.filter((t) => t.assigneeId === m.id).map((t) => `Task: ${t.title}`),
          ];
          await notify({
            to: m,
            teamId: h.teamId,
            hackathonId: h.id,
            type: "submission_reminder",
            title: `${h.name} submission due in ${countdown(h.submissionDeadline, now)}`,
            body: `${openItems.length} checklist item(s) open, ${openTasks.length} task(s) not done. ${mine.length} assigned to you.`,
            link: `/hackathons/${h.id}/submission`,
            emailAllowed: m.prefs.emailEnabled,
            dedupeKey: key,
            email: {
              subject: `${h.name}: submission due ${fmt(h.submissionDeadline, m.timezone, "EEE d MMM, HH:mm")}`,
              heading: `Submission for ${h.name} isn't done yet`,
              intro: `The final submission deadline is in ${countdown(h.submissionDeadline, now)}.`,
              rows: [
                ["Deadline", fmt(h.submissionDeadline, m.timezone, "EEE d MMM yyyy, HH:mm (zzz)")],
                ["Submission status", (sub?.status ?? "not_started").replaceAll("_", " ")],
                ["Open checklist items", String(openItems.length)],
                ["Open tasks", String(openTasks.length)],
              ],
              list: mine.length ? { title: "Assigned to you", items: mine.slice(0, 15) } : undefined,
              cta: { label: "Open submission checklist", href: appUrl(`/hackathons/${h.id}/submission`) },
            },
          });
          record(key, m, "submission");
        }
      }
    }

    /* C. events: idea/application deadline, start, results */
    const one = async (kind: string, at: Date | null, title: string, intro: string, tiered: boolean) => {
      if (!at) return;
      for (const m of participants) {
        if (!m.prefs.eventReminders) continue;
        let tier: string | null;
        if (tiered) tier = tierFor(at, now, m.prefs);
        else tier = at.getTime() > now.getTime() && at.getTime() - now.getTime() <= DAY ? "24h" : null;
        if (!tier) continue;
        const key = `${kind}:${h.id}:${m.id}:${tier}`;
        if (!(await claim(key, m.id))) continue;
        await notify({
          to: m,
          teamId: h.teamId,
          hackathonId: h.id,
          type: `event_${kind}`,
          title: `${h.name}: ${title} in ${countdown(at, now)}`,
          body: intro,
          link: `/hackathons/${h.id}`,
          emailAllowed: m.prefs.emailEnabled,
          dedupeKey: key,
          email: {
            subject: `${h.name}: ${title} ${fmt(at, m.timezone, "EEE d MMM, HH:mm")}`,
            heading: `${title} — ${h.name}`,
            intro,
            rows: [
              ["When", fmt(at, m.timezone, "EEE d MMM yyyy, HH:mm (zzz)")],
              ["Starts in", countdown(at, now)],
            ],
            cta: { label: "Open hackathon", href: link },
          },
        });
        record(key, m, kind);
      }
    };
    await one("idea", h.ideaDeadline, "Idea submission deadline", "The idea / application deadline is approaching.", true);
    await one("start", h.startAt, "Hackathon starts", "The hackathon is about to start. Check the project workspace and task board.", false);
    await one("results", h.resultsAt, "Results announcement", "Results are announced soon. Record the outcome in hackBits when they're out.", false);

    /* D. stale progress: active build window, member has open tasks none touched in 72h */
    const buildStart = h.devStartAt ?? h.startAt;
    if (buildStart && h.submissionDeadline && buildStart <= now && now < h.submissionDeadline) {
      const rows = await db
        .select({ assigneeId: schema.tasks.assigneeId, last: sql<Date>`max(${schema.tasks.updatedAt})` })
        .from(schema.tasks)
        .innerJoin(schema.projects, eq(schema.projects.id, schema.tasks.projectId))
        .where(and(eq(schema.projects.hackathonId, h.id), ne(schema.tasks.status, "done"), isNotNull(schema.tasks.assigneeId)))
        .groupBy(schema.tasks.assigneeId);
      for (const r of rows) {
        const m = participants.find((p) => p.id === r.assigneeId);
        if (!m || !m.prefs.teamReminders) continue;
        if (new Date(r.last).getTime() > now.getTime() - 3 * DAY) continue;
        const key = `stale:${h.id}:${m.id}:${now.toISOString().slice(0, 10)}`;
        if (!(await claim(key, m.id))) continue;
        await notify({
          to: m,
          teamId: h.teamId,
          hackathonId: h.id,
          type: "stale_progress",
          title: `${h.name}: your tasks haven't moved in 3 days`,
          body: "Update their status so the team knows where things stand.",
          link: `/hackathons/${h.id}/tasks`,
          emailAllowed: false,
        });
        record(key, m, "stale");
      }
    }
  }

  /* D. tasks due soon / overdue (any active hackathon) */
  const taskRows = await db
    .select({
      id: schema.tasks.id,
      title: schema.tasks.title,
      dueAt: schema.tasks.dueAt,
      hackathonId: schema.hackathons.id,
      hackathonName: schema.hackathons.name,
      teamId: schema.hackathons.teamId,
      user: { id: schema.users.id, email: schema.users.email, name: schema.users.name, timezone: schema.users.timezone },
      prefs: schema.notificationPreferences,
    })
    .from(schema.tasks)
    .innerJoin(schema.projects, eq(schema.projects.id, schema.tasks.projectId))
    .innerJoin(schema.hackathons, eq(schema.hackathons.id, schema.projects.hackathonId))
    .innerJoin(schema.users, eq(schema.users.id, schema.tasks.assigneeId))
    .leftJoin(schema.notificationPreferences, eq(schema.notificationPreferences.userId, schema.users.id))
    .where(
      and(
        ne(schema.tasks.status, "done"),
        notInArray(schema.hackathons.status, ["completed", "withdrawn", "submitted"]),
        lte(schema.tasks.dueAt, new Date(now.getTime() + DAY)),
        gte(schema.tasks.dueAt, new Date(now.getTime() - 14 * DAY)),
      ),
    );
  for (const t of taskRows) {
    const prefs = t.prefs ?? DEFAULT_PREFS;
    if (!prefs.taskReminders || !t.dueAt) continue;
    const overdue = t.dueAt < now;
    const key = overdue ? `taskoverdue:${t.id}:${now.toISOString().slice(0, 10)}` : `taskdue:${t.id}`;
    if (!(await claim(key, t.user.id))) continue;
    const to = { ...t.user, prefs };
    await notify({
      to,
      teamId: t.teamId,
      hackathonId: t.hackathonId,
      type: overdue ? "task_overdue" : "task_due",
      title: overdue ? `Overdue: ${t.title}` : `Due in ${countdown(t.dueAt, now)}: ${t.title}`,
      body: `${t.hackathonName} · due ${fmt(t.dueAt, t.user.timezone)}`,
      link: `/hackathons/${t.hackathonId}/tasks`,
      emailAllowed: prefs.emailEnabled,
      dedupeKey: key,
      email: {
        subject: overdue ? `Overdue task: ${t.title} (${t.hackathonName})` : `Task due soon: ${t.title} (${t.hackathonName})`,
        heading: overdue ? "A task assigned to you is overdue" : "A task assigned to you is due soon",
        intro: `${t.title} — ${t.hackathonName}`,
        rows: [["Due", fmt(t.dueAt, t.user.timezone, "EEE d MMM yyyy, HH:mm (zzz)")]],
        cta: { label: "Open task board", href: appUrl(`/hackathons/${t.hackathonId}/tasks`) },
      },
    });
    record(key, to, overdue ? "task_overdue" : "task_due");
  }

  summary.emailsRetried = await retryFailedEmails(now);
  return summary;
}
