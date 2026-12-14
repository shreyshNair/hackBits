import "server-only";
import { and, eq, notInArray } from "drizzle-orm";
import { getDb, schema } from "@/db";

/** Makes sure every current team member has a registration row for this hackathon. */
export async function ensureRegistrations(hackathonId: string, teamId: string) {
  const db = await getDb();
  const members = await db.select({ userId: schema.teamMembers.userId }).from(schema.teamMembers).where(eq(schema.teamMembers.teamId, teamId));
  if (!members.length) return;
  await db
    .insert(schema.registrations)
    .values(members.map((m) => ({ hackathonId, userId: m.userId })))
    .onConflictDoNothing();
}

/** When someone joins a team, give them a checklist row on every live hackathon. */
export async function backfillRegistrationsForMember(teamId: string, userId: string) {
  const db = await getDb();
  const live = await db
    .select({ id: schema.hackathons.id })
    .from(schema.hackathons)
    .where(and(eq(schema.hackathons.teamId, teamId), notInArray(schema.hackathons.status, ["completed", "withdrawn"])));
  if (!live.length) return;
  await db
    .insert(schema.registrations)
    .values(live.map((h) => ({ hackathonId: h.id, userId })))
    .onConflictDoNothing();
}
