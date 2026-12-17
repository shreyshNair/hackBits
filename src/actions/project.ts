"use server";

import { revalidatePath } from "next/cache";
import { and, eq, max } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireHackathonAccess, requireActiveTeam, isUuid, canManage, canEditHackathon } from "@/lib/team";
import { audit } from "@/lib/server-utils";
import { notify } from "@/lib/notify";
import { parseLocal } from "@/lib/domain";
import {
  projectSchema,
  taskSchema,
  docSchema,
  submissionSchema,
  submissionItemSchema,
  formObject,
  zodErrors,
  type ActionState,
} from "@/lib/validation";

async function projectFor(hackathonId: string) {
  const db = await getDb();
  const [p] = await db.select().from(schema.projects).where(eq(schema.projects.hackathonId, hackathonId));
  if (p) return p;
  const [created] = await db.insert(schema.projects).values({ hackathonId }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(schema.projects).where(eq(schema.projects.hackathonId, hackathonId)))[0];
}

/** Verifies a member id belongs to the hackathon's team (prevents assigning outsiders). */
async function assertMember(teamId: string, userId: string | null) {
  if (!userId) return true;
  const db = await getDb();
  const [m] = await db
    .select({ id: schema.teamMembers.id })
    .from(schema.teamMembers)
    .where(and(eq(schema.teamMembers.teamId, teamId), eq(schema.teamMembers.userId, userId)));
  return !!m;
}

/** Loads a task and verifies the caller's team owns it. */
async function taskAccess(taskId: string) {
  const ctx = await requireActiveTeam();
  if (!isUuid(taskId)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ task: schema.tasks, teamId: schema.hackathons.teamId, hackathonId: schema.hackathons.id, hackathonName: schema.hackathons.name })
    .from(schema.tasks)
    .innerJoin(schema.projects, eq(schema.projects.id, schema.tasks.projectId))
    .innerJoin(schema.hackathons, eq(schema.hackathons.id, schema.projects.hackathonId))
    .where(eq(schema.tasks.id, taskId));
  if (!row || row.teamId !== ctx.team.id) return null;
  return { ctx, ...row };
}

/* ───── project overview ───── */

export async function saveProject(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const parsed = projectSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const p = await projectFor(hackathonId);
  const db = await getDb();
  await db.update(schema.projects).set({ ...parsed.data, updatedAt: new Date() }).where(eq(schema.projects.id, p.id));
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "project.update", entityType: "project", entityId: p.id });
  revalidatePath(`/hackathons/${hackathonId}`, "layout");
  return { ok: true, message: "Project saved." };
}

/* ───── tasks ───── */

export async function createTask(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const parsed = taskSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (!(await assertMember(ctx.team.id, parsed.data.assigneeId))) return { ok: false, fieldErrors: { assigneeId: "Pick a teammate" } };
  const p = await projectFor(hackathonId);
  const db = await getDb();
  const [{ m }] = await db.select({ m: max(schema.tasks.position) }).from(schema.tasks).where(eq(schema.tasks.projectId, p.id));
  const [t] = await db
    .insert(schema.tasks)
    .values({
      ...parsed.data,
      dueAt: parseLocal(parsed.data.dueAt, ctx.user.timezone),
      projectId: p.id,
      createdBy: ctx.user.id,
      position: (m ?? 0) + 1,
      completedAt: parsed.data.status === "done" ? new Date() : null,
    })
    .returning();
  if (t.assigneeId && t.assigneeId !== ctx.user.id) {
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, t.assigneeId));
    await notify({
      to: u,
      teamId: ctx.team.id,
      hackathonId,
      type: "task_assigned",
      title: `${ctx.user.name} assigned you “${t.title}”`,
      body: ctx.hackathon.name,
      link: `/hackathons/${hackathonId}/tasks?task=${t.id}`,
      emailAllowed: false,
    });
  }
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "task.create", entityType: "task", entityId: t.id });
  revalidatePath("/", "layout");
  return { ok: true, message: "Task added." };
}

export async function updateTask(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await taskAccess(String(fd.get("taskId")));
  if (!a) return { ok: false, error: "Task not found." };
  const parsed = taskSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (!(await assertMember(a.teamId, parsed.data.assigneeId))) return { ok: false, fieldErrors: { assigneeId: "Pick a teammate" } };
  const db = await getDb();
  await db
    .update(schema.tasks)
    .set({
      ...parsed.data,
      dueAt: parseLocal(parsed.data.dueAt, a.ctx.user.timezone),
      updatedAt: new Date(),
      completedAt: parsed.data.status === "done" ? (a.task.completedAt ?? new Date()) : null,
    })
    .where(eq(schema.tasks.id, a.task.id));
  revalidatePath("/", "layout");
  return { ok: true, message: "Task updated." };
}

/** Kanban move: status change from drag-and-drop or the quick menu. */
export async function moveTask(taskId: string, status: string) {
  const a = await taskAccess(taskId);
  if (!a || !schema.taskStatus.enumValues.includes(status as never)) return { ok: false };
  const db = await getDb();
  await db
    .update(schema.tasks)
    .set({ status: status as never, updatedAt: new Date(), completedAt: status === "done" ? new Date() : null })
    .where(eq(schema.tasks.id, taskId));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteTask(fd: FormData) {
  const a = await taskAccess(String(fd.get("taskId")));
  if (!a) return;
  if (a.task.createdBy !== a.ctx.user.id && !canManage(a.ctx.role)) return;
  const db = await getDb();
  await db.delete(schema.tasks).where(eq(schema.tasks.id, a.task.id));
  await audit({ teamId: a.teamId, userId: a.ctx.user.id, action: "task.delete", entityType: "task", entityId: a.task.id });
  revalidatePath("/", "layout");
}

export async function addComment(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await taskAccess(String(fd.get("taskId")));
  if (!a) return { ok: false, error: "Task not found." };
  const body = String(fd.get("body") ?? "").trim().slice(0, 4000);
  if (!body) return { ok: false, fieldErrors: { body: "Write a comment first" } };
  const db = await getDb();
  await db.insert(schema.taskComments).values({ taskId: a.task.id, userId: a.ctx.user.id, body });
  await db.update(schema.tasks).set({ updatedAt: new Date() }).where(eq(schema.tasks.id, a.task.id));
  if (a.task.assigneeId && a.task.assigneeId !== a.ctx.user.id) {
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, a.task.assigneeId));
    await notify({
      to: u,
      teamId: a.teamId,
      hackathonId: a.hackathonId,
      type: "task_comment",
      title: `${a.ctx.user.name} commented on “${a.task.title}”`,
      body: body.slice(0, 140),
      link: `/hackathons/${a.hackathonId}/tasks?task=${a.task.id}`,
      emailAllowed: false,
    });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ───── documentation ───── */

export async function createDoc(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const parsed = docSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const p = await projectFor(hackathonId);
  const db = await getDb();
  const docId = String(fd.get("docId") ?? "");
  if (docId && isUuid(docId)) {
    await db
      .update(schema.projectDocs)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(schema.projectDocs.id, docId), eq(schema.projectDocs.projectId, p.id)));
  } else {
    await db.insert(schema.projectDocs).values({ ...parsed.data, projectId: p.id, createdBy: ctx.user.id });
  }
  revalidatePath(`/hackathons/${hackathonId}`, "layout");
  return { ok: true, message: "Saved to project docs." };
}

export async function deleteDoc(fd: FormData) {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const docId = String(fd.get("docId"));
  if (!isUuid(docId)) return;
  const p = await projectFor(hackathonId);
  const db = await getDb();
  const [doc] = await db
    .select()
    .from(schema.projectDocs)
    .where(and(eq(schema.projectDocs.id, docId), eq(schema.projectDocs.projectId, p.id)));
  if (!doc || (doc.createdBy !== ctx.user.id && !canManage(ctx.role))) return;
  await db.delete(schema.projectDocs).where(eq(schema.projectDocs.id, doc.id));
  revalidatePath(`/hackathons/${hackathonId}`, "layout");
}

/* ───── submission ───── */

export async function saveSubmission(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const parsed = submissionSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const db = await getDb();
  const [existing] = await db.select().from(schema.submissions).where(eq(schema.submissions.hackathonId, hackathonId));
  const becameSubmitted = parsed.data.status === "submitted" && existing?.status !== "submitted";
  const values = {
    ...parsed.data,
    updatedAt: new Date(),
    ...(becameSubmitted ? { submittedAt: new Date(), submittedBy: ctx.user.id } : {}),
    ...(parsed.data.status !== "submitted" ? { submittedAt: null, submittedBy: null } : {}),
  };
  if (existing) await db.update(schema.submissions).set(values).where(eq(schema.submissions.id, existing.id));
  else await db.insert(schema.submissions).values({ ...values, hackathonId });
  if (becameSubmitted) {
    await db.update(schema.hackathons).set({ status: "submitted", updatedAt: new Date() }).where(eq(schema.hackathons.id, hackathonId));
    const members = await db
      .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name, timezone: schema.users.timezone })
      .from(schema.teamMembers)
      .innerJoin(schema.users, eq(schema.users.id, schema.teamMembers.userId))
      .where(eq(schema.teamMembers.teamId, ctx.team.id));
    for (const m of members)
      await notify({
        to: m,
        teamId: ctx.team.id,
        hackathonId,
        type: "submitted",
        title: `${ctx.hackathon.name} was submitted`,
        body: `${ctx.user.name} recorded the final submission.`,
        link: `/hackathons/${hackathonId}/submission`,
        emailAllowed: false,
      });
  }
  await audit({ teamId: ctx.team.id, userId: ctx.user.id, action: "submission.update", entityType: "hackathon", entityId: hackathonId, meta: { status: parsed.data.status } });
  revalidatePath("/", "layout");
  return { ok: true, message: becameSubmitted ? "Submission recorded." : "Submission saved." };
}

export async function addSubmissionItem(_: ActionState, fd: FormData): Promise<ActionState> {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  const parsed = submissionItemSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (!(await assertMember(ctx.team.id, parsed.data.assigneeId))) return { ok: false, fieldErrors: { assigneeId: "Pick a teammate" } };
  const db = await getDb();
  await db.insert(schema.submissionItems).values({ ...parsed.data, dueAt: parseLocal(parsed.data.dueAt, ctx.user.timezone), hackathonId });
  revalidatePath(`/hackathons/${hackathonId}`, "layout");
  return { ok: true, message: "Requirement added." };
}

export async function toggleSubmissionItem(fd: FormData) {
  const hackathonId = String(fd.get("hackathonId"));
  await requireHackathonAccess(hackathonId);
  const db = await getDb();
  await db
    .update(schema.submissionItems)
    .set({ done: fd.get("done") === "true" })
    .where(and(eq(schema.submissionItems.id, String(fd.get("itemId"))), eq(schema.submissionItems.hackathonId, hackathonId)));
  revalidatePath("/", "layout");
}

export async function deleteSubmissionItem(fd: FormData) {
  const hackathonId = String(fd.get("hackathonId"));
  const ctx = await requireHackathonAccess(hackathonId);
  if (!canEditHackathon(ctx, ctx.hackathon.createdBy)) return;
  const itemId = String(fd.get("itemId"));
  if (!isUuid(itemId)) return;
  const db = await getDb();
  await db
    .delete(schema.submissionItems)
    .where(and(eq(schema.submissionItems.id, itemId), eq(schema.submissionItems.hackathonId, hackathonId)));
  revalidatePath(`/hackathons/${hackathonId}`, "layout");
}

/** Seeds the checklist with the usual deliverables. */
export async function seedSubmissionItems(fd: FormData) {
  const hackathonId = String(fd.get("hackathonId"));
  await requireHackathonAccess(hackathonId);
  const db = await getDb();
  const defaults = ["GitHub repository", "Live deployment", "Demo video", "Presentation slides", "Project description", "Final submission link"];
  await db.insert(schema.submissionItems).values(defaults.map((title, i) => ({ hackathonId, title, position: i })));
  revalidatePath(`/hackathons/${hackathonId}`, "layout");
}
