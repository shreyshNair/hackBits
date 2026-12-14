import "server-only";
import { asc, count, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Task } from "@/db/schema";
import type { BoardTask } from "@/components/task-board";
import { fmt } from "./utils";
import { toLocalInput } from "./domain";

export async function toBoardTasks(tasks: (Task & { hackathonId: string; hackathonName: string })[]): Promise<BoardTask[]> {
  const db = await getDb();
  const ids = tasks.map((t) => t.id);
  const counts = ids.length
    ? await db.select({ taskId: schema.taskComments.taskId, n: count() }).from(schema.taskComments).where(inArray(schema.taskComments.taskId, ids)).groupBy(schema.taskComments.taskId)
    : [];
  const cm = new Map(counts.map((c) => [c.taskId, c.n]));
  return tasks
    .sort((a, b) => a.position - b.position)
    .map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      assigneeId: t.assigneeId,
      dueAt: t.dueAt?.toISOString() ?? null,
      hackathonId: t.hackathonId,
      hackathonName: t.hackathonName,
      comments: cm.get(t.id) ?? 0,
    }));
}

/** Loads the drawer data for ?task=<id>, only if that task is in the given list (already team-scoped). */
export async function taskDrawer(taskId: string | undefined, allowed: Task[], tz: string) {
  if (!taskId) return null;
  const t = allowed.find((x) => x.id === taskId);
  if (!t) return null;
  const db = await getDb();
  const comments = await db
    .select({ id: schema.taskComments.id, body: schema.taskComments.body, userId: schema.taskComments.userId, userName: schema.users.name, createdAt: schema.taskComments.createdAt })
    .from(schema.taskComments)
    .leftJoin(schema.users, eq(schema.users.id, schema.taskComments.userId))
    .where(eq(schema.taskComments.taskId, t.id))
    .orderBy(asc(schema.taskComments.createdAt));
  return {
    task: {
      id: t.id,
      title: t.title,
      description: t.description ?? "",
      assigneeId: t.assigneeId ?? "",
      priority: t.priority,
      status: t.status,
      dueAt: toLocalInput(t.dueAt, tz),
      createdBy: t.createdBy ?? "",
      createdAt: fmt(t.createdAt, tz, "d MMM"),
    },
    comments: comments.map((c) => ({ id: c.id, body: c.body, userId: c.userId, userName: c.userName ?? "Former member", at: fmt(c.createdAt, tz, "d MMM, HH:mm") })),
  };
}
