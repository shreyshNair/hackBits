"use server";

import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { createSession, destroySession, hashPassword, verifyPassword, clientIp } from "@/lib/auth";
import { rateLimit, audit } from "@/lib/server-utils";
import { loginSchema, signupSchema, formObject, zodErrors, type ActionState } from "@/lib/validation";

function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function signup(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`signup:${ip}`, 8, 60 * 60_000).ok) return { ok: false, error: "Too many sign-ups from this network. Try again later." };
  const parsed = signupSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const { name, email, password, timezone } = parsed.data;
  const db = await getDb();
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (exists) return { ok: false, fieldErrors: { email: "An account with this email already exists. Log in instead." } };
  let tz = "UTC";
  try {
    if (timezone) {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      tz = timezone;
    }
  } catch {}
  const [user] = await db
    .insert(schema.users)
    .values({ name, email, passwordHash: await hashPassword(password), timezone: tz })
    .returning({ id: schema.users.id });
  await db.insert(schema.notificationPreferences).values({ userId: user.id }).onConflictDoNothing();
  await createSession(user.id);
  await audit({ userId: user.id, action: "user.signup" });
  const next = String(fd.get("next") ?? "");
  redirect(next ? safeNext(next) : "/onboarding");
}

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const { email, password } = parsed.data;
  // Per-IP ceiling first, so rotating the email address can't bypass the limit.
  const ipRl = rateLimit(`login-ip:${ip}`, 30, 15 * 60_000);
  if (!ipRl.ok) return { ok: false, error: `Too many attempts. Try again in ${Math.ceil(ipRl.retryInSec / 60)} min.` };
  const rl = rateLimit(`login:${ip}:${email}`, 8, 15 * 60_000);
  if (!rl.ok) return { ok: false, error: `Too many attempts. Try again in ${Math.ceil(rl.retryInSec / 60)} min.` };
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  // constant-ish time: always run bcrypt
  const ok = await verifyPassword(password, user?.passwordHash ?? "$2a$11$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  if (!user || !ok) return { ok: false, error: "Email or password is incorrect." };
  await createSession(user.id);
  redirect(safeNext(String(fd.get("next") ?? "")));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
