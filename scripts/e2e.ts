/**
 * Smoke test against a running hackBits server.
 *   APP_URL=http://localhost:3000 CRON_SECRET=... npm run test:e2e
 * Checks: health, auth redirects, invite-code privacy on public pages, cron auth,
 * reminder idempotency, and the deterministic Quick Add parser.
 * Run with `--conditions=react-server` (the npm script does) so server-only modules load.
 */
import assert from "node:assert/strict";
import { parseQuickAdd } from "../src/lib/smart";

const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = process.env.CRON_SECRET;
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

async function main() {
  console.log(`hackBits smoke test → ${base}\n`);

  await check("health endpoint reports db up", async () => {
    const r = await fetch(`${base}/api/health`);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).db, "up");
  });

  for (const p of ["/dashboard", "/hackathons", "/resources", "/team", "/api/files/00000000-0000-0000-0000-000000000000"]) {
    await check(`unauthenticated ${p} redirects to login`, async () => {
      const r = await fetch(`${base}${p}`, { redirect: "manual" });
      assert.ok([302, 303, 307, 308].includes(r.status), `status ${r.status}`);
      assert.match(r.headers.get("location") ?? "", /\/login/);
    });
  }

  await check("forged session cookie is rejected", async () => {
    const r = await fetch(`${base}/dashboard`, { redirect: "manual", headers: { cookie: "hb_session=forged-token" } });
    assert.ok([302, 303, 307, 308].includes(r.status), `status ${r.status}`);
  });

  await check("public pages send noindex and frame-deny headers", async () => {
    const r = await fetch(`${base}/login`);
    assert.match(r.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal(r.headers.get("x-frame-options"), "DENY");
  });

  if (secret) {
    await check("cron rejects missing bearer token", async () => {
      const r = await fetch(`${base}/api/cron/reminders`);
      assert.equal(r.status, 401);
    });
    await check("cron rejects wrong bearer token", async () => {
      const r = await fetch(`${base}/api/cron/reminders`, { headers: { authorization: "Bearer wrong" } });
      assert.equal(r.status, 401);
    });
    await check("cron is idempotent (second immediate run sends nothing)", async () => {
      const h = { authorization: `Bearer ${secret}` };
      const first = await fetch(`${base}/api/cron/reminders`, { headers: h });
      assert.equal(first.status, 200);
      const second = await (await fetch(`${base}/api/cron/reminders`, { headers: h })).json();
      assert.equal(second.ok, true);
      assert.deepEqual(second.sent, []);
    });
  } else {
    console.log("  skip cron checks (CRON_SECRET not set)");
  }

  const now = new Date("2026-12-15T06:00:00Z");
  await check("quick add parses name, organizer, deadline, code", () => {
    const { fields } = parseQuickAdd(
      "Add Smart India Hackathon by MoE, registration closes on 17 December 6pm, team code ABC123, hybrid",
      "Asia/Kolkata",
      now,
    );
    assert.equal(fields.name, "Smart India Hackathon");
    assert.equal(fields.organizer, "MoE");
    assert.equal(fields.teamInviteCode, "ABC123");
    assert.equal(fields.mode, "hybrid");
    assert.equal(fields.registrationDeadline, "2026-12-17T18:00");
  });
  await check("quick add leaves unknown fields empty", () => {
    const { fields } = parseQuickAdd("Add HackMIT", "Asia/Kolkata", now);
    assert.equal(fields.name, "HackMIT");
    assert.equal(fields.registrationDeadline, undefined);
    assert.equal(fields.prizePool, undefined);
  });

  console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
  process.exit(failures ? 1 : 0);
}

main();
