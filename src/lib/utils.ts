import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { TZDate } from "@date-fns/tz";
import { format, differenceInCalendarDays } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format an instant in the viewer's timezone. */
export function fmt(d: Date | string | null | undefined, tz: string, pattern = "EEE d MMM, HH:mm") {
  if (!d) return "—";
  return format(new TZDate(new Date(d), tz), pattern);
}

export type Urgency = "completed" | "overdue" | "today" | "soon" | "upcoming";

/** Urgency is evaluated in the viewer's timezone so "due today" means *their* today. */
export function urgencyOf(due: Date, tz: string, now = new Date(), completed = false): Urgency {
  if (completed) return "completed";
  if (due.getTime() < now.getTime()) return "overdue";
  const days = differenceInCalendarDays(new TZDate(due, tz), new TZDate(now, tz));
  if (days === 0) return "today";
  if (days <= 3) return "soon";
  return "upcoming";
}

export const urgencyLabel: Record<Urgency, string> = {
  completed: "Done",
  overdue: "Overdue",
  today: "Due today",
  soon: "Due soon",
  upcoming: "Upcoming",
};

/** Human countdown: "3d 4h", "5h 12m", "12m", "2d ago". */
export function countdown(due: Date, now = new Date()) {
  const ms = due.getTime() - now.getTime();
  const abs = Math.abs(ms);
  const d = Math.floor(abs / 864e5);
  const h = Math.floor((abs % 864e5) / 36e5);
  const m = Math.floor((abs % 36e5) / 6e4);
  const s = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  return ms < 0 ? `${s} ago` : s;
}

/** Normalizes a URL for duplicate detection: lowercase host, no protocol/www/query tracking/trailing slash. */
export function normalizeUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const params = [...u.searchParams.entries()]
      .filter(([k]) => !/^(utm_|ref$|fbclid|gclid)/i.test(k))
      .sort(([a], [b]) => a.localeCompare(b));
    const q = params.length ? "?" + new URLSearchParams(params).toString() : "";
    return `${host}${u.pathname.replace(/\/+$/, "")}${q}`.toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

/** Stable per-person hue so teammates are recognisable everywhere. */
export function personHue(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export const TIMEZONES: string[] =
  typeof Intl !== "undefined" && "supportedValuesOf" in Intl
    ? (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone")
    : ["UTC"];
