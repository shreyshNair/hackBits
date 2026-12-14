"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser, hashPassword, verifyPassword } from "@/lib/auth";
import { audit } from "@/lib/server-utils";
import { prefsSchema, profileSchema, formObject, zodErrors, type ActionState } from "@/lib/validation";

export async function saveProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const db = await getDb();
  await db.update(schema.users).set(parsed.data).where(eq(schema.users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function savePrefs(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const o = formObject(fd);
  const bool = (k: string) => (o[k] === "on" ? "true" : "");
  const parsed = prefsSchema.safeParse({
    emailEnabled: bool("emailEnabled"),
    registrationReminders: bool("registrationReminders"),
    submissionReminders: bool("submissionReminders"),
    eventReminders: bool("eventReminders"),
    teamReminders: bool("teamReminders"),
    taskReminders: bool("taskReminders"),
    reminderDays: o.reminderDays ?? "7,3,1",
    finalReminderHours: o.finalReminderHours ?? "6",
  });
  if (!parsed.success) return zodErrors(parsed.error);
  const db = await getDb();
  await db
    .insert(schema.notificationPreferences)
    .values({ userId: user.id, ...parsed.data })
    .onConflictDoUpdate({ target: schema.notificationPreferences.userId, set: { ...parsed.data, updatedAt: new Date() } });
  revalidatePath("/settings");
  return { ok: true, message: "Notification preferences saved." };
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < 8) return { ok: false, fieldErrors: { next: "Use at least 8 characters" } };
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
  if (!(await verifyPassword(current, u.passwordHash))) return { ok: false, fieldErrors: { current: "Current password is incorrect" } };
  await db.update(schema.users).set({ passwordHash: await hashPassword(next) }).where(eq(schema.users.id, user.id));
  // sign out other devices
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
  const { createSession } = await import("@/lib/auth");
  await createSession(user.id);
  await audit({ userId: user.id, action: "user.password.change" });
  return { ok: true, message: "Password changed. Other devices were signed out." };
}

export async function markNotificationRead(fd: FormData) {
  const user = await requireUser();
  const db = await getDb();
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(schema.notifications.id, String(fd.get("id"))), eq(schema.notifications.userId, user.id)));
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const user = await requireUser();
  const db = await getDb();
  await db.update(schema.notifications).set({ readAt: new Date() }).where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));
  revalidatePath("/", "layout");
}
