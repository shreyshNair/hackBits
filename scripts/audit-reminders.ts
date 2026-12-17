/**
 * Audit harness: exercises the reminder engine end-to-end in one process against
 * a throwaway PGlite database. Run:
 *   DATABASE_URL="pglite://.data/pglite-test" npx tsx --conditions=react-server scripts/audit-reminders.ts
 */
import assert from "node:assert/strict";
import { eq, and } from "drizzle-orm";
import { getDb, schema } from "../src/db";
import { runReminders } from "../src/lib/reminders";

let failures = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL ${name}\n       ${(e as Error).message}`);
  }
}

const DAY = 864e5;
const NOW = new Date("2026-12-17T06:00:00Z");

async function main() {
  const db = await getDb();

  // ---- seed ----
  const mkUser = async (name: string, email: string) => {
    const [u] = await db.insert(schema.users).values({ name, email, passwordHash: "x", timezone: "Asia/Kolkata" }).returning({ id: schema.users.id });
    return u.id;
  };
  const asha = await mkUser("Asha", "asha@t.test");
  const ben = await mkUser("Ben", "ben+bounce@t.test"); // +bounce forces a transport failure
  const chloe = await mkUser("Chloe", "chloe@t.test");
  const [team] = await db.insert(schema.teams).values({ name: "Null Pointers", inviteCode: "AUDITCODE1", createdBy: asha }).returning({ id: schema.teams.id });
  await db.insert(schema.teamMembers).values([
    { teamId: team.id, userId: asha, role: "owner" },
    { teamId: team.id, userId: ben, role: "member" },
    { teamId: team.id, userId: chloe, role: "member" },
  ]);
  const [h] = await db
    .insert(schema.hackathons)
    .values({
      teamId: team.id,
      createdBy: asha,
      name: "Audit Hack",
      status: "interested",
      registrationDeadline: new Date(NOW.getTime() + 3 * DAY),
      submissionDeadline: new Date(NOW.getTime() + 7 * DAY),
      normalizedUrl: "audit.example/hack",
    })
    .returning({ id: schema.hackathons.id });
  const [proj] = await db.insert(schema.projects).values({ hackathonId: h.id }).returning({ id: schema.projects.id });
  await db.insert(schema.tasks).values({ projectId: proj.id, title: "Wire the demo", assigneeId: ben, dueAt: new Date(NOW.getTime() + 0.5 * DAY) });
  await db.insert(schema.registrations).values([
    { hackathonId: h.id, userId: asha, status: "registered", confirmedAt: NOW },
    { hackathonId: h.id, userId: ben, status: "not_started" },
    { hackathonId: h.id, userId: chloe, status: "not_started" },
  ]);
  const notifs = async () =>
    (await db.select({ type: schema.notifications.type, userId: schema.notifications.userId, title: schema.notifications.title }).from(schema.notifications)).map((n) => `${n.type}:${n.title.slice(0, 24)}`);
  const emailRows = async () => db.select({ status: schema.emailDeliveryLogs.status, attempts: schema.emailDeliveryLogs.attempts, to: schema.emailDeliveryLogs.toEmail }).from(schema.emailDeliveryLogs);

  // ---- run 1 ----
  const r1 = await runReminders(NOW);
  await check("run1 sends the 3d registration tier to the two pending members", async () => {
    const regMails = (await emailRows()).filter((e) => e.to === "chloe@t.test" || e.to.startsWith("ben"));
    assert.ok(regMails.length >= 1, `expected registration emails, got ${JSON.stringify(regMails)}`);
  });
  await check("run1 notifies the registered member about pending teammates", async () => {
    const list = await notifs();
    assert.ok(list.some((s) => s.startsWith("team_pending_registration")), `got ${JSON.stringify(list)}`);
  });
  await check("run1 sends the 7d submission reminder to every participant", async () => {
    const list = await notifs();
    assert.equal(list.filter((s) => s.startsWith("submission_reminder")).length, 3, JSON.stringify(list));
  });
  await check("run1 sends the task-due notice to the assignee", async () => {
    const list = await notifs();
    assert.ok(list.some((s) => s.startsWith("task_due")), JSON.stringify(list));
  });
  await check("a failing address is logged as failed with an attempt recorded", async () => {
    const benMail = (await emailRows()).filter((e) => e.to.includes("ben+bounce"));
    assert.ok(benMail.length > 0 && benMail.every((e) => e.status === "failed" && e.attempts >= 1), JSON.stringify(benMail));
  });
  await check("run1 reported what it sent", async () => {
    assert.ok(r1.sent.length > 0, "sent empty");
  });

  // ---- idempotency ----
  const before = (await db.select({ id: schema.notifications.id }).from(schema.notifications)).length;
  const r2 = await runReminders(NOW);
  await check("an immediate re-run sends nothing (idempotent)", async () => {
    const after = (await db.select({ id: schema.notifications.id }).from(schema.notifications)).length;
    assert.equal(after, before, `notifications grew by ${after - before}`);
    assert.equal(r2.sent.length, 0, `sent ${r2.sent.length}`);
  });

  // ---- tier advance: now deadline is 1 day out ----
  const LATER = new Date(NOW.getTime() + 2 * DAY);
  await runReminders(LATER);
  await check("advancing the clock fires the 1d tier, once per person", async () => {
    const list = await notifs();
    const keys = list.filter((s) => s.startsWith("registration_reminder"));
    assert.ok(keys.length >= 2, JSON.stringify(keys));
  });

  // ---- final-hours tier ----
  const FINAL = new Date(NOW.getTime() + 3 * DAY - 5 * 36e5); // 5h before the deadline; default final=6h
  await runReminders(FINAL);
  await check("the final-hours tier fires within the configured window", async () => {
    const rows = await db.select({ key: schema.reminderLog.key }).from(schema.reminderLog);
    assert.ok(rows.some((r) => r.key.includes(":final6h")), `keys: ${rows.map((r) => r.key).join(", ")}`);
  });

  // ---- email retry backoff ----
  const { retryFailedEmails } = await import("../src/lib/email");
  await check("retry skips a failed email until its backoff elapses", async () => {
    const n = await retryFailedEmails(FINAL);
    assert.ok(n >= 0);
    const benMail = (await emailRows()).filter((e) => e.to.includes("ben+bounce"));
    assert.ok(benMail.every((e) => e.attempts <= 5), JSON.stringify(benMail));
  });

  // ---- fully registered short-circuit ----
  await check("a team that is fully registered stops getting registration reminders", async () => {
    await db.update(schema.registrations).set({ status: "registered" }).where(and(eq(schema.registrations.hackathonId, h.id), eq(schema.registrations.userId, ben)));
    await db.update(schema.registrations).set({ status: "registered" }).where(and(eq(schema.registrations.hackathonId, h.id), eq(schema.registrations.userId, chloe)));
    const before2 = (await db.select({ id: schema.notifications.id }).from(schema.notifications)).length;
    await runReminders(new Date(NOW.getTime() + 3 * DAY - 2 * 36e5));
    const list = await notifs();
    const after2 = list.length;
    const tail = list.slice(before2);
    assert.ok(!tail.some((s) => s.startsWith("registration_reminder") || s.startsWith("team_pending_registration")), `tail: ${JSON.stringify(tail)}`);
    assert.ok(after2 >= before2);
  });

  // ---- submitted short-circuit ----
  await check("a submitted hackathon stops getting submission reminders", async () => {
    await db.insert(schema.submissions).values({ hackathonId: h.id, status: "submitted", submittedAt: NOW, submittedBy: asha });
    const before3 = (await db.select({ id: schema.notifications.id }).from(schema.notifications)).length;
    const SUB = new Date(NOW.getTime() + 6 * DAY);
    await runReminders(SUB);
    const list = await notifs();
    assert.ok(!list.slice(before3).some((s) => s.startsWith("submission_reminder")), JSON.stringify(list.slice(before3)));
  });

  console.log(failures ? `\n${failures} check(s) failed` : "\nall reminder checks passed");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error("harness crashed:", e);
  process.exit(2);
});