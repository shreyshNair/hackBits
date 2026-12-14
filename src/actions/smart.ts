"use server";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { requireActiveTeam } from "@/lib/team";
import { rateLimit } from "@/lib/server-utils";
import { parseQuickAdd, extractFromHtml, type Extracted } from "@/lib/smart";
import { normalizeUrl } from "@/lib/utils";
import { getDb, schema } from "@/db";
import { and, eq } from "drizzle-orm";

export type SmartResult = { ok: boolean; error?: string; fields?: Extracted; sources?: Record<string, string>; duplicate?: { id: string; name: string } | null };

async function duplicateOf(teamId: string, url?: string) {
  const n = normalizeUrl(url);
  if (!n) return null;
  const db = await getDb();
  const [d] = await db
    .select({ id: schema.hackathons.id, name: schema.hackathons.name })
    .from(schema.hackathons)
    .where(and(eq(schema.hackathons.teamId, teamId), eq(schema.hackathons.normalizedUrl, n)))
    .limit(1);
  return d ?? null;
}

export async function quickAdd(text: string): Promise<SmartResult> {
  const ctx = await requireActiveTeam();
  if (!text || text.length > 2000) return { ok: false, error: "Write one or two sentences about the hackathon." };
  const { fields } = parseQuickAdd(text, ctx.user.timezone);
  if (Object.keys(fields).length === 0) return { ok: false, error: "Couldn't find any details in that. Try: “Add X Hackathon, registration closes 20 Dec, team code ABC123”." };
  return { ok: true, fields, duplicate: await duplicateOf(ctx.team.id, fields.registrationUrl) };
}

/* SSRF guard: only public http(s) hosts. */
function privateIp(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function safeFetch(raw: string, redirects = 3): Promise<{ html: string; finalUrl: string }> {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http and https links are supported.");
  if (u.port && !["80", "443"].includes(u.port)) throw new Error("That port isn't allowed.");
  const addrs = await lookup(u.hostname, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error("That website couldn't be found.");
  if (addrs.some((a) => privateIp(a.address))) throw new Error("That address isn't a public website.");
  const res = await fetch(u, {
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
    headers: { "User-Agent": "hackBitsBot/1.0 (+link preview)", Accept: "text/html,application/xhtml+xml" },
  });
  if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
    if (redirects <= 0) throw new Error("Too many redirects.");
    return safeFetch(new URL(res.headers.get("location")!, u).toString(), redirects - 1);
  }
  if (!res.ok) throw new Error(`The site responded with ${res.status}.`);
  if (!/html/i.test(res.headers.get("content-type") ?? "")) throw new Error("That link isn't a web page.");
  const reader = res.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < 2_000_000) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return { html: Buffer.concat(chunks).toString("utf8"), finalUrl: u.toString() };
}

export async function extractFromLink(url: string): Promise<SmartResult> {
  const ctx = await requireActiveTeam();
  if (!rateLimit(`extract:${ctx.user.id}`, 20, 10 * 60_000).ok) return { ok: false, error: "Too many lookups. Wait a few minutes." };
  let target: string;
  try {
    target = new URL(url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`).toString();
  } catch {
    return { ok: false, error: "That doesn't look like a link." };
  }
  const duplicate = await duplicateOf(ctx.team.id, target);
  try {
    const { html, finalUrl } = await safeFetch(target);
    const { fields, sources } = extractFromHtml(html, finalUrl, ctx.user.timezone);
    fields.registrationUrl ??= target;
    sources.registrationUrl ??= "the link you pasted";
    return { ok: true, fields, sources, duplicate };
  } catch (e) {
    return { ok: false, error: `Couldn't read that page: ${(e as Error).message} You can still fill the form by hand.`, duplicate, fields: { registrationUrl: target } };
  }
}
