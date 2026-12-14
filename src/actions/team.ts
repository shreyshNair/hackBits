"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser, clientIp } from "@/lib/auth";
import { ACTIVE_TEAM_COOKIE, requireTeamMember, AuthzError } from "@/lib/team";
import { rateLimit, audit } from "@/lib/server-utils";
import { backfillRegistrationsForMember } from "@/lib/registrations";
import { joinSchema, teamSchema, formObject, zodErrors, type ActionState } from "@/lib/validation";

const newCode = () => randomBytes(9).toString("base64url").replace(/[-_]/g, "x").slice(0, 10).toUpperCase();

async function setActiveTeam(teamId: string) {
  (await cookies()).set(ACTIVE_TEAM_COOKIE, teamId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 365 * 864e2,
  });
}

export async function createTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = teamSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const db = await getDb();
  const team = await db.transaction(async (tx) => {
    const [t] = await tx.insert(schema.teams).values({ name: parsed.data.name, inviteCode: newCode(), createdBy: user.id }).returning();
    await tx.insert(schema.teamMembers).values({ teamId: t.id, userId: user.id, role: "owner" });
    return t;
  });
  await audit({ teamId: team.id, userId: user.id, action: "team.create", entityType: "team", entityId: team.id });
  await setActiveTeam(team.id);
  redirect("/team?created=1");
}

export async function joinTeam(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const ip = await clientIp();
  if (!rateLimit(`join:${ip}:${user.id}`, 10, 15 * 60_000).ok) return { ok: false, error: "Too many attempts. Wait a few minutes and try again." };
  const parsed = joinSchema.safeParse(formObject(fd));
  if (!parsed.success) return { ok: false, fieldErrors: { code: "Enter the invite code your teammate shared." } };
  const code = parsed.data.code.replace(/^.*\/join\//, "").trim().toUpperCase();
  const db = await getDb();
  const [team] = await db.select().from(schema.teams).where(eq(schema.teams.inviteCode, code)).limit(1);
  if (!team || !team.inviteEnabled) return { ok: false, fieldErrors: { code: "That invite code isn't valid. Ask your team owner for a fresh one." } };

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: schema.teamMembers.id })
      .from(schema.teamMembers)
      .where(and(eq(schema.teamMembers.teamId, team.id), eq(schema.teamMembers.userId, user.id)));
    if (existing) return "already";
    const [{ n }] = await tx.select({ n: count() }).from(schema.teamMembers).where(eq(schema.teamMembers.teamId, team.id));
    if (n >= team.maxMembers) return "full";
    await tx.insert(schema.teamMembers).values({ teamId: team.id, userId: user.id, role: "member" });
    return "joined";
  });
  if (result === "full") return { ok: false, error: `${team.name} is full (${team.maxMembers} members).` };
  if (result === "joined") {
    await backfillRegistrationsForMember(team.id, user.id);
    await audit({ teamId: team.id, userId: user.id, action: "team.join", entityType: "team", entityId: team.id });
  }
  await setActiveTeam(team.id);
  redirect("/dashboard");
}

export async function switchTeam(fd: FormData) {
  const teamId = String(fd.get("teamId") ?? "");
  await requireTeamMember(teamId);
  await setActiveTeam(teamId);
  redirect("/dashboard");
}

export async function regenerateInvite(fd: FormData) {
  const teamId = String(fd.get("teamId"));
  const ctx = await requireTeamMember(teamId, ["owner", "admin"]);
  const db = await getDb();
  await db.update(schema.teams).set({ inviteCode: newCode() }).where(eq(schema.teams.id, teamId));
  await audit({ teamId, userId: ctx.user.id, action: "team.invite.regenerate" });
  revalidatePath("/team");
}

export async function updateTeamSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const teamId = String(fd.get("teamId"));
  try {
    const ctx = await requireTeamMember(teamId, ["owner", "admin"]);
    const parsed = teamSchema.safeParse(formObject(fd));
    if (!parsed.success) return zodErrors(parsed.error);
    const maxMembers = Math.min(50, Math.max(2, Number(fd.get("maxMembers") ?? 8) || 8));
    const db = await getDb();
    await db
      .update(schema.teams)
      .set({
        name: parsed.data.name,
        inviteEnabled: fd.get("inviteEnabled") === "on",
        membersCanEdit: fd.get("membersCanEdit") === "on",
        maxMembers,
      })
      .where(eq(schema.teams.id, teamId));
    await audit({ teamId, userId: ctx.user.id, action: "team.settings.update" });
    revalidatePath("/", "layout");
    return { ok: true, message: "Team settings saved." };
  } catch (e) {
    if (e instanceof AuthzError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function changeRole(fd: FormData) {
  const teamId = String(fd.get("teamId"));
  const userId = String(fd.get("userId"));
  const role = String(fd.get("role")) as "admin" | "member" | "owner";
  const ctx = await requireTeamMember(teamId, ["owner"]);
  if (!["admin", "member", "owner"].includes(role) || userId === ctx.user.id) return;
  const db = await getDb();
  await db.transaction(async (tx) => {
    if (role === "owner") {
      // ownership transfer: current owner becomes admin
      await tx.update(schema.teamMembers).set({ role: "admin" }).where(and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, ctx.user.id)));
    }
    await tx.update(schema.teamMembers).set({ role }).where(and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, userId)));
  });
  await audit({ teamId, userId: ctx.user.id, action: "team.member.role", entityType: "user", entityId: userId, meta: { role } });
  revalidatePath("/team");
}

export async function removeMember(fd: FormData) {
  const teamId = String(fd.get("teamId"));
  const userId = String(fd.get("userId"));
  const ctx = await requireTeamMember(teamId, ["owner", "admin"]);
  const db = await getDb();
  const [target] = await db
    .select({ role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .where(and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, userId)));
  if (!target || target.role === "owner" || userId === ctx.user.id) return;
  if (ctx.role === "admin" && target.role === "admin") return;
  await db.delete(schema.teamMembers).where(and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, userId)));
  await audit({ teamId, userId: ctx.user.id, action: "team.member.remove", entityType: "user", entityId: userId });
  revalidatePath("/team");
}

export async function leaveTeam(fd: FormData) {
  const teamId = String(fd.get("teamId"));
  const ctx = await requireTeamMember(teamId);
  if (ctx.role === "owner") redirect("/team?error=owner-cannot-leave");
  const db = await getDb();
  await db.delete(schema.teamMembers).where(and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, ctx.user.id)));
  await audit({ teamId, userId: ctx.user.id, action: "team.leave" });
  (await cookies()).delete(ACTIVE_TEAM_COOKIE);
  redirect("/dashboard");
}
