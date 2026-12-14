import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { TeamRole } from "@/db/schema";
import { requireUser, type SessionUser } from "./auth";

/**
 * Data access layer for team isolation.
 * Every read/write of team data goes through one of these guards. They resolve the
 * caller's membership from the DB — never from client input — and 404 on mismatch,
 * so other teams' records are indistinguishable from non-existent ones.
 */

export const ACTIVE_TEAM_COOKIE = "hb_team";

export type TeamContext = {
  user: SessionUser;
  team: { id: string; name: string; inviteCode: string; inviteEnabled: boolean; membersCanEdit: boolean; maxMembers: number };
  role: TeamRole;
};

export const listMyTeams = cache(async (userId: string) => {
  const db = await getDb();
  return db
    .select({ id: schema.teams.id, name: schema.teams.name, role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .innerJoin(schema.teams, eq(schema.teams.id, schema.teamMembers.teamId))
    .where(eq(schema.teamMembers.userId, userId))
    .orderBy(asc(schema.teamMembers.joinedAt));
});

async function membership(userId: string, teamId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ team: schema.teams, role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .innerJoin(schema.teams, eq(schema.teams.id, schema.teamMembers.teamId))
    .where(and(eq(schema.teamMembers.userId, userId), eq(schema.teamMembers.teamId, teamId)))
    .limit(1);
  return row ?? null;
}

function toCtx(user: SessionUser, row: NonNullable<Awaited<ReturnType<typeof membership>>>): TeamContext {
  const t = row.team;
  return {
    user,
    role: row.role,
    team: {
      id: t.id,
      name: t.name,
      inviteCode: t.inviteCode,
      inviteEnabled: t.inviteEnabled,
      membersCanEdit: t.membersCanEdit,
      maxMembers: t.maxMembers,
    },
  };
}

/** The workspace the user is currently in. Redirects to onboarding when they have no team. */
export const requireActiveTeam = cache(async (): Promise<TeamContext> => {
  const user = await requireUser();
  const wanted = (await cookies()).get(ACTIVE_TEAM_COOKIE)?.value;
  if (wanted) {
    const row = await membership(user.id, wanted);
    if (row) return toCtx(user, row);
  }
  const teams = await listMyTeams(user.id);
  if (teams.length === 0) redirect("/onboarding");
  const row = await membership(user.id, teams[0].id);
  return toCtx(user, row!);
});

/** For server actions that receive a teamId: verifies membership (and role, if given). */
export async function requireTeamMember(teamId: string, roles?: TeamRole[]): Promise<TeamContext> {
  const user = await requireUser();
  const row = await membership(user.id, teamId);
  if (!row) notFound();
  if (roles && !roles.includes(row.role)) throw new AuthzError("You don't have permission to do that.");
  return toCtx(user, row);
}

/** Loads a hackathon and verifies the caller belongs to its team. */
export async function requireHackathonAccess(hackathonId: string) {
  if (!isUuid(hackathonId)) notFound();
  const user = await requireUser();
  const db = await getDb();
  const [h] = await db.select().from(schema.hackathons).where(eq(schema.hackathons.id, hackathonId)).limit(1);
  if (!h) notFound();
  const row = await membership(user.id, h.teamId);
  if (!row) notFound();
  return { ...toCtx(user, row), hackathon: h };
}

export function canManage(role: TeamRole) {
  return role === "owner" || role === "admin";
}

export function canEditHackathon(ctx: TeamContext, createdBy: string | null) {
  return canManage(ctx.role) || ctx.team.membersCanEdit || createdBy === ctx.user.id;
}

export class AuthzError extends Error {}

export function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export async function teamMembersOf(teamId: string) {
  const db = await getDb();
  return db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      timezone: schema.users.timezone,
      role: schema.teamMembers.role,
      joinedAt: schema.teamMembers.joinedAt,
    })
    .from(schema.teamMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.teamMembers.userId))
    .where(eq(schema.teamMembers.teamId, teamId))
    .orderBy(asc(schema.teamMembers.joinedAt));
}
