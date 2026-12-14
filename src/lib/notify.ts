import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { sendEmail, renderEmail } from "./email";

export type Prefs = typeof schema.notificationPreferences.$inferSelect;

export const DEFAULT_PREFS: Omit<Prefs, "userId" | "updatedAt"> = {
  emailEnabled: true,
  registrationReminders: true,
  submissionReminders: true,
  eventReminders: true,
  teamReminders: true,
  taskReminders: true,
  reminderDays: [7, 3, 1],
  finalReminderHours: 6,
};

export async function getPrefs(userId: string): Promise<Omit<Prefs, "userId" | "updatedAt">> {
  const db = await getDb();
  const [p] = await db.select().from(schema.notificationPreferences).where(eq(schema.notificationPreferences.userId, userId)).limit(1);
  return p ?? DEFAULT_PREFS;
}

export type Recipient = { id: string; email: string; name: string; timezone: string };

/** In-app notification + (optionally) email. The email carries the same dedupe key. */
export async function notify(opts: {
  to: Recipient;
  teamId: string | null;
  hackathonId?: string | null;
  type: string;
  title: string;
  body: string;
  link: string;
  email?: Parameters<typeof renderEmail>[0] & { subject: string } | null;
  emailAllowed: boolean;
  dedupeKey?: string;
}) {
  const db = await getDb();
  await db.insert(schema.notifications).values({
    userId: opts.to.id,
    teamId: opts.teamId,
    hackathonId: opts.hackathonId ?? null,
    type: opts.type,
    title: opts.title,
    body: opts.body,
    link: opts.link,
  });
  if (opts.email && opts.emailAllowed) {
    const { subject, ...tpl } = opts.email;
    const { html, text } = renderEmail(tpl);
    await sendEmail({ userId: opts.to.id, to: opts.to.email, subject, html, text, kind: opts.type, dedupeKey: opts.dedupeKey });
  }
}
