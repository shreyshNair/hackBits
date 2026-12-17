/**
 * Audit harness for pure logic: Quick Add parsing, URL normalization, timezone
 * conversion, registration math, and the team-role invariant.
 *   DATABASE_URL="pglite://.data/pglite-test" npx tsx --conditions=react-server scripts/audit-logic.ts
 */
import assert from "node:assert/strict";
import { parseQuickAdd, extractFromHtml, parseDate } from "../src/lib/smart";
import { normalizeUrl, countdown } from "../src/lib/utils";
import { parseLocal, toLocalInput, regStats } from "../src/lib/domain";

let failures = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ok   ${name}`);
  } catch (e) {
    failures++;
    console.log(`  FAIL ${name}\n       ${(e as Error).message}`);
  }
}
const NOW = new Date("2026-12-17T06:00:00Z");
const IST = "Asia/Kolkata";

/* ───────── URL normalization ───────── */
check("normalizeUrl strips www, protocol, trailing slash and tracking params", () => {
  assert.equal(normalizeUrl("https://www.SIH.example.org/2026/"), "sih.example.org/2026");
  assert.equal(normalizeUrl("https://sih.example.org/2026?utm_source=x&utm_medium=y"), "sih.example.org/2026");
  assert.equal(normalizeUrl("http://Example.com/a?b=2&a=1"), "example.com/a?a=1&b=2");
});
check("normalizeUrl returns null for empty input", () => {
  assert.equal(normalizeUrl(null), null);
  assert.equal(normalizeUrl(""), null);
});
check("normalizeUrl treats a non-URL string as its lowercase self", () => {
  assert.equal(normalizeUrl("Not A Url"), "not a url");
});

/* ───────── Quick Add parsing ───────── */
check("quick add: name, organizer, deadline, code, mode", () => {
  const { fields } = parseQuickAdd("Add Smart India Hackathon by MoE, registration closes on 17 December 6pm, team code ABC123, hybrid", IST, NOW);
  assert.equal(fields.name, "Smart India Hackathon");
  assert.equal(fields.organizer, "MoE");
  assert.equal(fields.teamInviteCode, "ABC123");
  assert.equal(fields.mode, "hybrid");
  assert.equal(fields.registrationDeadline, "2026-12-17T18:00");
});
check("quick add: leaves unknown fields empty", () => {
  const { fields } = parseQuickAdd("Add HackMIT", IST, NOW);
  assert.equal(fields.name, "HackMIT");
  assert.equal(fields.registrationDeadline, undefined);
  assert.equal(fields.prizePool, undefined);
});
check("quick add: submission deadline and prize", () => {
  const { fields } = parseQuickAdd("Add ETHIndia, submissions close 5 January, prize pool $50,000", IST, NOW);
  assert.equal(fields.submissionDeadline, "2027-01-05T23:59", JSON.stringify(fields));
  assert.equal(fields.prizePool, "$50,000");
});
check("quick add: does not invent a year when the date already passed", () => {
  // 17 Dec "now"; "3 January" should roll to next year
  const { fields } = parseQuickAdd("Add Winter Jam, registration closes 3 January", IST, NOW);
  assert.equal(fields.registrationDeadline, "2027-01-03T23:59", JSON.stringify(fields));
});
check("quick add: same-year date stays in the current year", () => {
  const { fields } = parseQuickAdd("Add Spring Jam, registration closes 20 December", IST, NOW);
  assert.equal(fields.registrationDeadline, "2026-12-20T23:59", JSON.stringify(fields));
});

/* Probe for field mis-assignment across realistic phrasings. */
const phraseCases: { text: string; expect: Record<string, string | undefined> }[] = [
  { text: "Add AI Summit, idea submission deadline 10 Jan, final submission 20 Jan", expect: { ideaDeadline: "2027-01-10T23:59", submissionDeadline: "2027-01-20T23:59" } },
  { text: "Add Web3 Build, results announced 25 Jan", expect: { resultsAt: "2027-01-25T23:59" } },
  { text: "Add Health Hack, starts 15 Jan, ends 17 Jan", expect: { startAt: "2027-01-15T09:00", endAt: "2027-01-17T23:59" } },
];
for (const c of phraseCases) {
  check(`quick add phrase: "${c.text.slice(0, 52)}…"`, () => {
    const { fields } = parseQuickAdd(c.text, IST, NOW);
    for (const [k, v] of Object.entries(c.expect)) assert.equal((fields as Record<string, string | undefined>)[k], v, JSON.stringify(fields));
  });
}

/* ───────── date parsing in a timezone ───────── */
check("parseDate reads a bare 'today' in the viewer's timezone", () => {
  const r = parseDate("due today", IST, NOW);
  assert.equal(r?.value, "2026-12-17T23:59");
});
check("parseLocal converts IST wall time to the correct instant", () => {
  const d = parseLocal("2026-12-20T18:00", IST);
  assert.equal(d?.toISOString(), "2026-12-20T12:30:00.000Z");
});
check("toLocalInput round-trips through a different timezone", () => {
  const d = parseLocal("2026-12-20T18:00", IST);
  assert.equal(toLocalInput(d, "America/New_York"), "2026-12-20T07:30");
});
check("parseLocal handles a DST spring-forward gap without throwing", () => {
  const d = parseLocal("2026-03-08T02:30", "America/New_York");
  assert.ok(d instanceof Date && !isNaN(d.getTime()), String(d));
});
check("parseLocal returns null for garbage", () => {
  assert.equal(parseLocal("not a date", IST), null);
  assert.equal(parseLocal("", IST), null);
});

/* ───────── registration math ───────── */
check("regStats: one registered member never means the team is registered", () => {
  const s = regStats([{ userId: "a", status: "registered" }, { userId: "b", status: "not_started" }]);
  assert.equal(s.complete, false);
  assert.equal(s.registered, 1);
  assert.equal(s.total, 2);
});
check("regStats: opted-out members are excluded from the total", () => {
  const s = regStats([{ userId: "a", status: "registered" }, { userId: "b", status: "not_participating" }]);
  assert.equal(s.complete, true);
  assert.equal(s.total, 1);
});
check("regStats: an empty roster is not complete", () => {
  assert.equal(regStats([]).complete, false);
});

/* ───────── countdown ───────── */
check("countdown formats future and past durations", () => {
  assert.equal(countdown(new Date(NOW.getTime() + 3 * 864e5 + 4 * 36e5), NOW), "3d 4h");
  assert.equal(countdown(new Date(NOW.getTime() - 2 * 864e5), NOW), "2d 0h ago");
});

/* ───────── HTML extraction ───────── */
const jsonLdHtml = `<html><head>
<script type="application/ld+json">{"@type":"Event","name":"Hack the Planet","startDate":"2027-02-01T09:00:00+05:30","endDate":"2027-02-03T18:00:00+05:30","organizer":{"name":"Planet Org"},"eventAttendanceMode":"https://schema.org/OfflineEventAttendanceMode","location":{"name":"Bengaluru"}}</script>
<title>Hack the Planet | Planet Org</title></head><body>Registration closes on 20 January 2027. Prize pool $25,000</body></html>`;
check("extractFromHtml reads JSON-LD and records the source of each field", () => {
  const { fields, sources } = extractFromHtml(jsonLdHtml, "https://planet.example/hack", IST, NOW);
  assert.equal(fields.name, "Hack the Planet");
  assert.equal(fields.organizer, "Planet Org");
  assert.equal(fields.mode, "offline");
  assert.equal(fields.startAt, "2027-02-01T09:00");
  assert.equal(fields.registrationDeadline, "2027-01-20T23:59", JSON.stringify(fields));
  assert.equal(sources.name, "structured data");
});
check("extractFromHtml survives malformed JSON-LD", () => {
  const html = `<script type="application/ld+json">{not json}</script><title>Broken | Site</title>`;
  const { fields } = extractFromHtml(html, "https://x.example", IST, NOW);
  assert.equal(fields.name, "Broken");
});

/* ───────── team role invariant (exercises lib/roles.ts changeMemberRole) ───────── */
import { getDb, schema } from "../src/db";
import { eq } from "drizzle-orm";
import { changeMemberRole } from "../src/lib/roles";

async function roleInvariant() {
  const db = await getDb();
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const [owner] = await db.insert(schema.users).values({ name: "Owner", email: `o${stamp}@t.test`, passwordHash: "x" }).returning({ id: schema.users.id });
  const [t] = await db.insert(schema.teams).values({ name: "Role Team", inviteCode: `RC${stamp}`, createdBy: owner.id }).returning({ id: schema.teams.id });
  await db.insert(schema.teamMembers).values({ teamId: t.id, userId: owner.id, role: "owner" });

  // A target that is NOT a team member must be rejected without demoting the owner.
  const ghost = "00000000-0000-4000-8000-000000000000";
  const rejected = await changeMemberRole(db, { teamId: t.id, actorId: owner.id, targetId: ghost, role: "owner" });
  const afterReject = await db
    .select({ userId: schema.teamMembers.userId, role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .where(eq(schema.teamMembers.teamId, t.id));
  check("rejects a target who is not a team member and keeps the owner", () => {
    assert.equal(rejected.ok, false, "changeMemberRole should reject a non-member target");
    assert.equal(afterReject.filter((r) => r.role === "owner").length, 1, `roles after rejected change = ${JSON.stringify(afterReject)}`);
    assert.equal(afterReject.find((r) => r.userId === owner.id)?.role, "owner", "the owner must not be demoted");
  });

  // Adding a real second member lets ownership transfer atomically.
  const [member] = await db.insert(schema.users).values({ name: "Member", email: `m${stamp}@t.test`, passwordHash: "x" }).returning({ id: schema.users.id });
  await db.insert(schema.teamMembers).values({ teamId: t.id, userId: member.id, role: "member" });
  const transferred = await changeMemberRole(db, { teamId: t.id, actorId: owner.id, targetId: member.id, role: "owner" });
  const afterTransfer = await db
    .select({ userId: schema.teamMembers.userId, role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .where(eq(schema.teamMembers.teamId, t.id));
  check("transfers ownership and leaves exactly one owner", () => {
    assert.equal(transferred.ok, true, "changeMemberRole should accept a real member");
    assert.equal(afterTransfer.filter((r) => r.role === "owner").length, 1, `roles after transfer = ${JSON.stringify(afterTransfer)}`);
    assert.equal(afterTransfer.find((r) => r.userId === member.id)?.role, "owner");
    assert.equal(afterTransfer.find((r) => r.userId === owner.id)?.role, "admin");
  });
}

(async () => {
  await roleInvariant();
  console.log(failures ? `\n${failures} check(s) failed` : "\nall logic checks passed");
  process.exit(failures ? 1 : 0);
})();