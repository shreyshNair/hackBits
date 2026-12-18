import "server-only";
import { and, eq, lte, lt, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";

/**
 * Email delivery with a durable log:
 *  1. Every email is first written to email_delivery_logs. A unique dedupe_key makes a second
 *     enqueue of the same reminder a no-op (duplicate prevention across retries and cron overlaps).
 *  2. Delivery is attempted immediately; failures get exponential backoff and are retried by the cron run.
 *
 * Providers: EMAIL_PROVIDER=resend | brevo | console. Defaults to resend when RESEND_API_KEY is set,
 * brevo when BREVO_API_KEY is set, otherwise console (logs only — for local development and tests).
 */

const MAX_ATTEMPTS = 5;

type Provider = "resend" | "brevo" | "console";
function provider(): Provider {
  const p = process.env.EMAIL_PROVIDER as Provider | undefined;
  if (p) return p;
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.BREVO_API_KEY) return "brevo";
  return "console";
}

const FROM = () => process.env.EMAIL_FROM || "hackBits <reminders@hackbits.local>";

export type OutgoingEmail = {
  userId: string | null;
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: string;
  dedupeKey?: string;
};

/** Returns the log id, or null when this dedupe key was already enqueued. */
export async function sendEmail(msg: OutgoingEmail): Promise<string | null> {
  const db = await getDb();
  const [row] = await db
    .insert(schema.emailDeliveryLogs)
    .values({
      userId: msg.userId,
      toEmail: msg.to,
      subject: msg.subject,
      kind: msg.kind,
      dedupeKey: msg.dedupeKey ?? null,
      html: msg.html,
      text: msg.text,
      status: "queued",
    })
    .onConflictDoNothing({ target: schema.emailDeliveryLogs.dedupeKey })
    .returning({ id: schema.emailDeliveryLogs.id });
  if (!row) return null;
  await deliver(row.id);
  return row.id;
}

async function deliver(id: string) {
  const db = await getDb();
  const [m] = await db.select().from(schema.emailDeliveryLogs).where(eq(schema.emailDeliveryLogs.id, id)).limit(1);
  if (!m || m.status === "sent") return;
  try {
    const providerId = await transport({ to: m.toEmail, subject: m.subject, html: m.html, text: m.text, idempotencyKey: m.dedupeKey ?? m.id });
    await db
      .update(schema.emailDeliveryLogs)
      .set({ status: "sent", providerId, sentAt: new Date(), attempts: m.attempts + 1, lastError: null, nextAttemptAt: null })
      .where(eq(schema.emailDeliveryLogs.id, id));
  } catch (err) {
    const attempts = m.attempts + 1;
    await db
      .update(schema.emailDeliveryLogs)
      .set({
        status: "failed",
        attempts,
        lastError: String((err as Error).message ?? err).slice(0, 500),
        nextAttemptAt: attempts >= MAX_ATTEMPTS ? null : new Date(Date.now() + 2 ** attempts * 5 * 60_000),
      })
      .where(eq(schema.emailDeliveryLogs.id, id));
  }
}

/** Retries failed emails whose backoff has elapsed. Called by the cron job. */
export async function retryFailedEmails(now = new Date()) {
  const db = await getDb();
  const due = await db
    .select({ id: schema.emailDeliveryLogs.id })
    .from(schema.emailDeliveryLogs)
    .where(
      and(
        inArray(schema.emailDeliveryLogs.status, ["failed", "queued"]),
        lt(schema.emailDeliveryLogs.attempts, MAX_ATTEMPTS),
        lte(schema.emailDeliveryLogs.nextAttemptAt, now),
      ),
    )
    .limit(50);
  for (const r of due) await deliver(r.id);
  return due.length;
}

async function transport(m: { to: string; subject: string; html: string; text: string; idempotencyKey: string }): Promise<string> {
  const p = provider();
  if (p === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": m.idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify({ from: FROM(), to: [m.to], subject: m.subject, html: m.html, text: m.text }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Resend ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
    return (body as { id?: string }).id ?? "resend";
  }
  if (p === "brevo") {
    const from = FROM();
    const match = /^(.*)<(.+)>$/.exec(from);
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: match ? { name: match[1].trim(), email: match[2].trim() } : { email: from },
        to: [{ email: m.to }],
        subject: m.subject,
        htmlContent: m.html,
        textContent: m.text,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
    return (body as { messageId?: string }).messageId ?? "brevo";
  }
  // console transport: deterministic failure hook for testing retries (addresses containing "+bounce").
  if (m.to.includes("+bounce")) throw new Error("console transport: simulated bounce");
  console.log(`[email:console] → ${m.to} | ${m.subject}`);
  return `console-${Date.now()}`;
}

/* ───── template ───── */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(opts: {
  heading: string;
  intro: string;
  rows?: [string, string][];
  list?: { title: string; items: string[] };
  cta?: { label: string; href: string };
  footer?: string;
}) {
  const rows = (opts.rows ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:#5E5780;font-size:13px;width:150px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#1C1638;font-size:14px;font-weight:600">${esc(v)}</td></tr>`,
    )
    .join("");
  const list = opts.list
    ? `<p style="margin:20px 0 6px;font-size:13px;color:#5E5780">${esc(opts.list.title)}</p><ul style="margin:0;padding-left:18px;color:#1C1638;font-size:14px;line-height:1.6">${opts.list.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
    : "";
  const cta = opts.cta
    ? `<a href="${esc(opts.cta.href)}" style="display:inline-block;margin-top:24px;background:#6A4BF5;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:600;font-size:14px">${esc(opts.cta.label)}</a>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#F7F5FC;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #E4E0F0;border-radius:12px" cellpadding="0" cellspacing="0"><tr><td style="padding:28px">
<p style="margin:0 0 18px;font-weight:800;font-size:15px;color:#1C1638">hack<span style="color:#6A4BF5">Bits</span></p>
<h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#1C1638">${esc(opts.heading)}</h1>
<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#423A63">${esc(opts.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${list}${cta}
</td></tr></table>
<p style="max-width:560px;margin:14px auto 0;font-size:12px;color:#8A84A8;line-height:1.5">${esc(opts.footer ?? "You get this because you're on a hackBits team. Change reminder settings in Settings → Notifications.")}</p>
</td></tr></table></body></html>`;
  const text = [
    opts.heading,
    "",
    opts.intro,
    "",
    ...(opts.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    ...(opts.list ? ["", opts.list.title, ...opts.list.items.map((i) => `- ${i}`)] : []),
    ...(opts.cta ? ["", `${opts.cta.label}: ${opts.cta.href}`] : []),
  ].join("\n");
  return { html, text };
}
