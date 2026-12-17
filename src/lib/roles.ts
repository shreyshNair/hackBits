import { and, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "../db/schema";

/**
 * Framework-free team-role logic.
 *
 * Takes the drizzle handle (a db or an open transaction) explicitly so it can run
 * from server actions and from plain scripts without a Next request context.
 * Never import "@/lib/team", "@/lib/auth", "next/headers" or "server-only" here.
 */

export type ChangeableRole = "admin" | "member" | "owner";
export type ChangeRoleResult = { ok: true } | { ok: false; error: string };

type RoleExecutor = Pick<PgDatabase<PgQueryResultHKT, typeof schema>, "select" | "update">;

const membership = (teamId: string, userId: string) =>
  and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, userId));

/**
 * Changes a team member's role inside the caller's transaction.
 *
 * Ownership transfers promote the target first and demote the actor second, so a
 * failed promotion can never strip the team of its only owner. The target must
 * already belong to the team (a forged/stale id is rejected before any write).
 */
export async function changeMemberRole(
  db: RoleExecutor,
  {
    teamId,
    actorId,
    targetId,
    role,
  }: { teamId: string; actorId: string; targetId: string; role: ChangeableRole },
): Promise<ChangeRoleResult> {
  if (targetId === actorId) return { ok: false, error: "You can't change your own role." };

  const [target] = await db
    .select({ id: schema.teamMembers.id })
    .from(schema.teamMembers)
    .where(membership(teamId, targetId))
    .limit(1);
  if (!target) return { ok: false, error: "That user isn't a member of this team." };

  if (role === "owner") {
    // Promote before demoting: the team keeps an owner at every point in the transaction.
    await db.update(schema.teamMembers).set({ role: "owner" }).where(membership(teamId, targetId));
    await db.update(schema.teamMembers).set({ role: "admin" }).where(membership(teamId, actorId));
  } else {
    await db.update(schema.teamMembers).set({ role }).where(membership(teamId, targetId));
  }

  return { ok: true };
}