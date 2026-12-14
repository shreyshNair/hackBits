import "server-only";
import { cache } from "react";
import { and, desc, eq, inArray, isNull, count, asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { teamMembersOf } from "./team";
import { hackathonEvents, regStats, type CalEvent } from "./domain";

export type WorkspaceHackathon = Awaited<ReturnType<typeof loadWorkspace>>["hackathons"][number];

/**
 * Loads a team's whole workspace in a handful of queries. Teams are small (≤ ~10 people,
 * dozens of hackathons), so aggregating in memory keeps the dashboard logic simple and correct.
 */
export const loadWorkspace = cache(async (teamId: string) => {
  const db = await getDb();
  const [members, hacks] = await Promise.all([
    teamMembersOf(teamId),
    db.select().from(schema.hackathons).where(eq(schema.hackathons.teamId, teamId)).orderBy(desc(schema.hackathons.createdAt)),
  ]);
  const ids = hacks.map((h) => h.id);
  const [regs, subs, projects, events] = await Promise.all([
    ids.length ? db.select().from(schema.registrations).where(inArray(schema.registrations.hackathonId, ids)) : [],
    ids.length ? db.select().from(schema.submissions).where(inArray(schema.submissions.hackathonId, ids)) : [],
    ids.length ? db.select().from(schema.projects).where(inArray(schema.projects.hackathonId, ids)) : [],
    db.select().from(schema.teamEvents).where(eq(schema.teamEvents.teamId, teamId)).orderBy(asc(schema.teamEvents.startsAt)),
  ]);
  const projectIds = projects.map((p) => p.id);
  const [tasks, items] = await Promise.all([
    projectIds.length ? db.select().from(schema.tasks).where(inArray(schema.tasks.projectId, projectIds)) : [],
    ids.length ? db.select().from(schema.submissionItems).where(inArray(schema.submissionItems.hackathonId, ids)) : [],
  ]);
  const memberIds = new Set(members.map((m) => m.id));
  const nameOf = new Map(members.map((m) => [m.id, m.name]));

  const hackathons = hacks.map((h) => {
    // only current members count; departed members' rows are ignored
    const hRegs = regs.filter((r) => r.hackathonId === h.id && memberIds.has(r.userId));
    const roster = members.map((m) => {
      const r = hRegs.find((x) => x.userId === m.id);
      return { id: m.id, name: m.name, status: r?.status ?? "not_started", reg: r ?? null };
    });
    const stats = regStats(roster.map((r) => ({ userId: r.id, status: r.status })));
    const project = projects.find((p) => p.hackathonId === h.id) ?? null;
    const hTasks = project ? tasks.filter((t) => t.projectId === project.id) : [];
    const sub = subs.find((s) => s.hackathonId === h.id) ?? null;
    const hItems = items.filter((i) => i.hackathonId === h.id);
    return {
      ...h,
      roster,
      regStats: stats,
      project,
      tasks: hTasks,
      taskDone: hTasks.filter((t) => t.status === "done").length,
      submission: sub,
      items: hItems,
      submitted: sub?.status === "submitted",
      projectStarted: hTasks.length > 0 || !!project?.name || !!project?.repoUrl,
    };
  });

  const calEvents: CalEvent[] = [
    ...hackathons.flatMap((h) => hackathonEvents(h, { teamRegistered: h.regStats.complete, submitted: h.submitted })),
    ...events.map((e) => ({
      id: e.id,
      title: e.title,
      hackathonId: e.hackathonId,
      hackathonName: hacks.find((h) => h.id === e.hackathonId)?.name ?? null,
      at: e.startsAt,
      kind: (e.type === "meeting" ? "meeting" : "milestone") as CalEvent["kind"],
      isDeadline: false,
      completed: false,
      href: e.hackathonId ? `/hackathons/${e.hackathonId}` : "/calendar",
    })),
    ...hackathons.flatMap((h) =>
      h.tasks
        .filter((t) => t.dueAt)
        .map((t) => ({
          id: `task:${t.id}`,
          title: t.title,
          hackathonId: h.id,
          hackathonName: h.name,
          at: t.dueAt!,
          kind: "task" as const,
          isDeadline: true,
          completed: t.status === "done",
          href: `/hackathons/${h.id}/tasks?task=${t.id}`,
        })),
    ),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  return { members, hackathons, calEvents, teamEvents: events, nameOf, allTasks: tasks };
});

export const unreadCount = cache(async (userId: string) => {
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
  return n;
});

export const ACTIVE_STATUSES = ["interested", "applying", "registered", "building"] as const;
export function isLive(status: string) {
  return (ACTIVE_STATUSES as readonly string[]).includes(status);
}
