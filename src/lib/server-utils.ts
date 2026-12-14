import "server-only";
import { getDb, schema } from "@/db";

/* ───── rate limiting ─────
 * Fixed-window counter in process memory. Good enough for a single instance / Fluid Compute
 * instance reuse; swap for Upstash Redis when running many instances (see README). */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryInSec: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return { ok: true, retryInSec: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryInSec: Math.ceil((b.resetAt - now) / 1000) };
}

/* ───── audit log ───── */
export async function audit(
  entry: { teamId?: string | null; userId?: string | null; action: string; entityType?: string; entityId?: string; meta?: Record<string, unknown> },
) {
  const db = await getDb();
  await db.insert(schema.auditLogs).values({
    teamId: entry.teamId ?? null,
    userId: entry.userId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    meta: entry.meta,
  });
}

export function appUrl(path = "") {
  const base = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "");
  return base + path;
}
