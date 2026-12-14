import { TZDate } from "@date-fns/tz";

/**
 * Deterministic parsing for Quick Add and link extraction.
 * Principle: a field is only filled when the text actually contains it. Nothing is guessed —
 * a missing year is the only thing inferred (next occurrence of that date).
 */

export type Extracted = Partial<{
  name: string;
  organizer: string;
  websiteUrl: string;
  registrationUrl: string;
  description: string;
  category: string;
  mode: "online" | "offline" | "hybrid";
  location: string;
  prizePool: string;
  teamSizeMin: string;
  teamSizeMax: string;
  registrationOpensAt: string;
  registrationDeadline: string;
  ideaDeadline: string;
  devStartAt: string;
  startAt: string;
  endAt: string;
  submissionDeadline: string;
  resultsAt: string;
  teamName: string;
  teamInviteCode: string;
}>;

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
  jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const TIME = "(?:\\s*(?:at|@|,)?\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?(?![\\d/]))?";

const pad = (n: number) => String(n).padStart(2, "0");

function todayIn(tz: string, now = new Date()) {
  const z = new TZDate(now, tz);
  return { y: z.getFullYear(), m: z.getMonth(), d: z.getDate() };
}

function toTime(h?: string, mi?: string, ap?: string): [number, number] | null {
  if (!h) return null;
  let hh = Number(h);
  const mm = mi ? Number(mi) : 0;
  const ampm = ap?.toLowerCase().replace(/\./g, "");
  if (!ampm && !mi) return null; // a bare number isn't a time
  if (ampm === "pm" && hh < 12) hh += 12;
  if (ampm === "am" && hh === 12) hh = 0;
  if (hh > 23 || mm > 59) return null;
  return [hh, mm];
}

/** Finds the first date in `s`. Returns a datetime-local string (wall time in `tz`) and the match span. */
export function parseDate(s: string, tz: string, now = new Date()): { value: string; index: number; length: number } | null {
  const t = todayIn(tz, now);
  const candidates: { y?: number; m: number; d: number; time: [number, number] | null; index: number; length: number }[] = [];
  let m: RegExpExecArray | null;

  const iso = new RegExp(`(\\d{4})-(\\d{2})-(\\d{2})(?:[T ](\\d{2}):(\\d{2}))?`, "i");
  if ((m = iso.exec(s))) candidates.push({ y: +m[1], m: +m[2] - 1, d: +m[3], time: m[4] ? [+m[4], +m[5]] : null, index: m.index, length: m[0].length });

  const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MON}\\.?,?(?:\\s+(\\d{4}))?${TIME}`, "i");
  if ((m = dm.exec(s))) candidates.push({ y: m[3] ? +m[3] : undefined, m: MONTHS[m[2].toLowerCase()], d: +m[1], time: toTime(m[4], m[5], m[6]), index: m.index, length: m[0].length });

  const md = new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(\\d{4}))?${TIME}`, "i");
  if ((m = md.exec(s))) candidates.push({ y: m[3] ? +m[3] : undefined, m: MONTHS[m[1].toLowerCase()], d: +m[2], time: toTime(m[4], m[5], m[6]), index: m.index, length: m[0].length });

  const slash = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/; // day-first, full year required to avoid ambiguity
  if ((m = slash.exec(s))) candidates.push({ y: +m[3], m: +m[2] - 1, d: +m[1], time: null, index: m.index, length: m[0].length });

  const rel = new RegExp(`\\b(today|tonight|tomorrow|in\\s+(\\d{1,2})\\s+days?)${TIME}`, "i");
  if ((m = rel.exec(s))) {
    const add = /tomorrow/i.test(m[1]) ? 1 : m[2] ? +m[2] : 0;
    const base = new Date(Date.UTC(t.y, t.m, t.d + add));
    candidates.push({ y: base.getUTCFullYear(), m: base.getUTCMonth(), d: base.getUTCDate(), time: toTime(m[3], m[4], m[5]), index: m.index, length: m[0].length });
  }

  const valid = candidates.filter((c) => c.m >= 0 && c.m <= 11 && c.d >= 1 && c.d <= 31).sort((a, b) => a.index - b.index);
  const c = valid[0];
  if (!c) return null;
  let y = c.y;
  if (y === undefined) {
    // next occurrence: this year unless that date already passed
    y = c.m < t.m || (c.m === t.m && c.d < t.d) ? t.y + 1 : t.y;
  }
  const [hh, mm] = c.time ?? [23, 59];
  return { value: `${y}-${pad(c.m + 1)}-${pad(c.d)}T${pad(hh)}:${pad(mm)}`, index: c.index, length: c.length };
}

const FIELD_RULES: { field: keyof Extracted; re: RegExp }[] = [
  { field: "registrationOpensAt", re: /regist\w*\s+(?:opens?|starts?|begins?)/i },
  { field: "registrationDeadline", re: /(regist\w*|sign[\s-]?ups?|applications?|apply)[^.,;]{0,25}?(clos\w*|deadline|ends?|due|by|last date|until|before)|(deadline|last date)[^.,;]{0,12}(regist\w*|apply|applications?)/i },
  { field: "ideaDeadline", re: /(idea|ppt|proposal|abstract|round\s*1|prelim\w*)[^.,;]{0,30}/i },
  { field: "submissionDeadline", re: /(submi\w*|final\s+deadline|project\s+due)/i },
  { field: "resultsAt", re: /(results?|winners?|announce\w*)/i },
  { field: "devStartAt", re: /(development|build(?:ing)?\s+phase|coding)\s+(starts?|begins?|from)/i },
  { field: "startAt", re: /(hackathon|event|it)?\s*(starts?|begins?|kicks?\s*off|from)\b/i },
  { field: "endAt", re: /\b(ends?|finishes|concludes|till|until|to)\b/i },
];

/** Quick add: "Add Smart India Hackathon, registration closes on 20 December, team code ABC123." */
export function parseQuickAdd(input: string, tz: string, now = new Date()): { fields: Extracted; found: string[] } {
  const text = input.replace(/\s+/g, " ").trim();
  const out: Extracted = {};

  const url = /https?:\/\/[^\s,;]+/i.exec(text)?.[0]?.replace(/[.)]+$/, "");
  if (url) out.registrationUrl = url;

  const code = /\b(?:team|invite|invitation|referral|join)\s*(?:code|id)\s*(?:is|:|=)?\s*([A-Za-z0-9][A-Za-z0-9_-]{3,39})/i.exec(text);
  if (code) out.teamInviteCode = code[1];

  const teamName = /\bteam\s+name\s*(?:is|:|=)?\s*["“]?([^,;."”]{2,60})/i.exec(text);
  if (teamName) out.teamName = teamName[1].trim();

  const prize = /\b(?:prize(?:\s+pool)?|prizes?\s+worth|worth)\s*(?:of|is|:)?\s*([$₹€£]?\s?[\d.,]+\s?(?:k|K|L|lakhs?|lacs?|cr|crores?|M|million)?(?:\s?(?:USD|INR|EUR|GBP))?)/i.exec(text);
  if (prize) out.prizePool = prize[1].trim();

  const org = /\b(?:organi[sz]ed|hosted|run)\s+by\s+([^,;.]{2,80})/i.exec(text);
  if (org) out.organizer = org[1].trim();

  if (/\bhybrid\b/i.test(text)) out.mode = "hybrid";
  else if (/\b(offline|in[\s-]person|on[\s-]?site)\b/i.test(text)) out.mode = "offline";
  else if (/\b(online|virtual|remote)\b/i.test(text)) out.mode = "online";

  const loc = /\b(?:location|venue|held)\s*(?:is|:|at|in)?\s*(?:at|in)?\s+([A-Z][^,;.]{1,60})/.exec(text);
  if (loc) out.location = loc[1].trim();

  const size = /\bteams?\s+(?:size\s+)?(?:of\s+)?(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\b/i.exec(text) ?? /\bteams?\s+(?:size\s+)?(?:of\s+)?(?:up\s+to\s+)?(\d{1,2})\b/i.exec(text);
  if (size) {
    if (size[2]) {
      out.teamSizeMin = size[1];
      out.teamSizeMax = size[2];
    } else out.teamSizeMax = size[1];
  }

  // name: text after a leading verb, up to the first clause break or keyword
  const head = text
    .replace(/https?:\/\/\S+/gi, ",")
    .replace(/^(please\s+)?(add|track|new|create|save)\s+(the\s+)?/i, "")
    .split(/[,;]|\s+[-–]\s+|\s+(?:registration|regist|deadline|on|from|starts?|which|that|with|team\s+code|organi[sz]ed|hosted|run\s+by)\b/i)[0]
    ?.trim();
  if (head && head.length >= 2 && head.length <= 120 && !/^https?:/i.test(head)) {
    // "Foo Hack by Acme" → name "Foo Hack", organizer "Acme" (only when the text didn't already say who organises it)
    const by = /^(.{2,}?)\s+by\s+(.{2,80})$/i.exec(head);
    if (by && !out.organizer) {
      out.name = by[1].replace(/[.]+$/, "");
      out.organizer = by[2].replace(/[.]+$/, "").trim();
    } else {
      out.name = (by ? by[1] : head).replace(/[.]+$/, "");
    }
  }

  // dates: per clause, the keyword decides which field the date belongs to
  const clauses = text.split(/[;,]|\.\s|\band\b(?=[^,]*\d)/i);
  for (const clause of clauses) {
    const range = new RegExp(`\\bfrom\\s+(.+?)\\s+(?:to|till|until|-|–)\\s+(.+)`, "i").exec(clause);
    if (range && !/regist|submi/i.test(clause)) {
      const a = parseDate(range[1], tz, now);
      const b = parseDate(range[2], tz, now);
      if (a && !out.startAt) out.startAt = a.value.replace(/T23:59$/, "T09:00");
      if (b && !out.endAt) out.endAt = b.value;
      if (a || b) continue;
    }
    const d = parseDate(clause, tz, now);
    if (!d) continue;
    const rule = FIELD_RULES.find((r) => r.re.test(clause) && !out[r.field]);
    if (rule) {
      const v = rule.field === "startAt" || rule.field === "devStartAt" ? d.value.replace(/T23:59$/, "T09:00") : d.value;
      (out as Record<string, string>)[rule.field] = v;
    } else if (!out.registrationDeadline && /\b(by|before|closes?|deadline|due)\b/i.test(clause)) {
      out.registrationDeadline = d.value;
    }
  }

  return { fields: out, found: Object.keys(out) };
}

/* ───────────── HTML extraction ───────────── */

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}

function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i");
  const tag = re.exec(html)?.[0];
  const c = tag && /content=["']([^"']*)["']/i.exec(tag)?.[1];
  return c ? decode(c).trim() : undefined;
}

type JsonLdEvent = {
  "@type"?: string | string[];
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  url?: string;
  eventAttendanceMode?: string;
  location?: { name?: string; address?: string | { addressLocality?: string; addressCountry?: string } } | { name?: string }[];
  organizer?: { name?: string } | { name?: string }[];
};

function jsonLdEvents(html: string): JsonLdEvent[] {
  const out: JsonLdEvent[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const data = JSON.parse(m[1].trim());
      const flat = (Array.isArray(data) ? data : data["@graph"] ?? [data]) as JsonLdEvent[];
      for (const d of flat) {
        const t = ([] as string[]).concat(d["@type"] ?? []);
        if (t.some((x) => /Event|Hackathon/i.test(x))) out.push(d);
      }
    } catch {}
  }
  return out;
}

function isoToLocal(iso: string | undefined, tz: string) {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return undefined;
  // date-only values have no time — keep them as end-of-day wall time
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${iso}T23:59`;
  const z = new TZDate(d, tz);
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}T${pad(z.getHours())}:${pad(z.getMinutes())}`;
}

export function extractFromHtml(html: string, pageUrl: string, tz: string, now = new Date()): { fields: Extracted; sources: Record<string, string> } {
  const fields: Extracted = {};
  const sources: Record<string, string> = {};
  const set = <K extends keyof Extracted>(k: K, v: Extracted[K] | undefined, src: string) => {
    if (v && !fields[k]) {
      fields[k] = v;
      sources[k] = src;
    }
  };

  const ev = jsonLdEvents(html)[0];
  if (ev) {
    set("name", ev.name?.trim(), "structured data");
    set("description", ev.description?.trim().slice(0, 2000), "structured data");
    set("startAt", isoToLocal(ev.startDate, tz), "structured data");
    set("endAt", isoToLocal(ev.endDate, tz), "structured data");
    const org = Array.isArray(ev.organizer) ? ev.organizer[0] : ev.organizer;
    set("organizer", org?.name, "structured data");
    const loc = Array.isArray(ev.location) ? ev.location[0] : ev.location;
    if (loc && "name" in loc) {
      const addr = ("address" in loc ? loc.address : undefined) as string | { addressLocality?: string } | undefined;
      const place = [loc.name, typeof addr === "string" ? addr : addr?.addressLocality].filter(Boolean).join(", ");
      if (place && !/online|virtual/i.test(place)) set("location", place, "structured data");
    }
    if (ev.eventAttendanceMode) {
      const m = /Online/i.test(ev.eventAttendanceMode) ? "online" : /Mixed/i.test(ev.eventAttendanceMode) ? "hybrid" : /Offline/i.test(ev.eventAttendanceMode) ? "offline" : undefined;
      set("mode", m, "structured data");
    }
  }

  const title = meta(html, "og:title") ?? decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "").trim();
  set("name", title?.split(/\s[|–—-]\s/)[0]?.trim() || undefined, "page title");
  set("organizer", meta(html, "og:site_name"), "page metadata");
  set("description", (meta(html, "og:description") ?? meta(html, "description"))?.slice(0, 2000), "page metadata");
  set("websiteUrl", pageUrl, "the link you pasted");

  // visible text: look for dates next to deadline keywords
  const text = decode(
    html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .slice(0, 200_000);

  const probes: { field: keyof Extracted; re: RegExp }[] = [
    { field: "registrationDeadline", re: /(registration|applications?|sign[\s-]?ups?)\s*(?:closes?|deadline|ends?|due|close date)\s*(?:on|:|-|by)?\s*/gi },
    { field: "registrationDeadline", re: /(?:last date|deadline)\s*(?:to|for)\s*(?:register|apply|registration)\s*(?:is|:|-)?\s*/gi },
    { field: "registrationOpensAt", re: /registrations?\s*(?:opens?|starts?|begins?)\s*(?:on|:|-)?\s*/gi },
    { field: "ideaDeadline", re: /(?:idea|ppt|proposal)\s*submission\s*(?:deadline|closes?|due|ends?)?\s*(?:on|:|-|by)?\s*/gi },
    { field: "submissionDeadline", re: /(?:project\s+|final\s+)?submissions?\s*(?:deadline|close|closes|due|ends?)\s*(?:on|:|-|by)?\s*/gi },
    { field: "resultsAt", re: /(?:results?|winners?)\s*(?:will be\s*)?(?:announced|declared|announcement)\s*(?:on|:|-)?\s*/gi },
  ];
  for (const p of probes) {
    if (fields[p.field]) continue;
    let m: RegExpExecArray | null;
    while ((m = p.re.exec(text))) {
      const window = text.slice(m.index + m[0].length, m.index + m[0].length + 60);
      const d = parseDate(window, tz, now);
      if (d && d.index < 25) {
        set(p.field, d.value, "page text");
        break;
      }
    }
  }

  const prize = /(?:prize pool|total prizes?|in prizes|prizes? worth|worth of prizes)\s*(?:of|:|-)?\s*([$₹€£]\s?[\d.,]+\s?(?:k|K|L|lakhs?|cr|M|million)?)|([$₹€£]\s?[\d.,]+\s?(?:k|K|L|lakhs?|cr|M|million)?)\s*(?:in prizes|prize pool|worth of prizes)/i.exec(text);
  if (prize) set("prizePool", (prize[1] ?? prize[2]).trim(), "page text");

  return { fields, sources };
}
