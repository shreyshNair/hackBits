import { timingSafeEqual } from "node:crypto";
import { runReminders } from "@/lib/reminders";

/**
 * Scheduled reminder run. Invoked by Vercel Cron / GitHub Actions / any scheduler:
 *   GET /api/cron/reminders   Authorization: Bearer $CRON_SECRET
 * Idempotent — safe to call as often as every few minutes.
 */
export const maxDuration = 300;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // dev convenience only
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

async function handle(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  // ?now=ISO lets tests simulate a future clock — only outside production.
  const nowParam = url.searchParams.get("now");
  const now = nowParam && process.env.NODE_ENV !== "production" ? new Date(nowParam) : new Date();
  const started = Date.now();
  try {
    const summary = await runReminders(now);
    console.log(`[cron] reminders: ${summary.sent.length} sent, ${summary.emailsRetried} retried in ${Date.now() - started}ms`);
    return Response.json({ ok: true, ms: Date.now() - started, ...summary });
  } catch (e) {
    console.error("[cron] reminders failed", e);
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
