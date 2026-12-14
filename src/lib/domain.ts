import { TZDate } from "@date-fns/tz";
import type { Hackathon, RegistrationStatus, TaskStatus, HackathonStatus } from "@/db/schema";

/* ───── labels ───── */

export const REG_STATUS: Record<RegistrationStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  registered: "Registered",
  issue: "Registration issue",
  not_participating: "Not participating",
};

export const HACK_STATUS: Record<HackathonStatus, string> = {
  interested: "Interested",
  applying: "Applying",
  registered: "Registered",
  building: "Building",
  submitted: "Submitted",
  completed: "Completed",
  withdrawn: "Withdrawn",
};

export const TASK_STATUS: Record<TaskStatus, string> = {
  backlog: "Backlog",
  todo: "To do",
  in_progress: "In progress",
  in_review: "In review",
  done: "Completed",
};

export const SUB_STATUS = {
  not_started: "Not started",
  in_progress: "In progress",
  ready_for_review: "Ready for review",
  submitted: "Submitted",
} as const;

export const RESOURCE_KIND = {
  invite_code: "Invitation code",
  team_code: "Team code",
  link: "Link",
  discord: "Discord",
  whatsapp: "WhatsApp group",
  contact: "Organizer contact",
  document: "Document",
  other: "Other",
} as const;

export const DOC_KIND = {
  idea: "Idea",
  research: "Research",
  documentation: "Docs",
  api: "API reference",
  note: "Note",
  meeting: "Meeting notes",
  decision: "Decision",
} as const;

/* ───── hackathon dates → calendar events ───── */

export const DATE_FIELDS = [
  { key: "registrationOpensAt", label: "Registration opens", kind: "registration", deadline: false },
  { key: "registrationDeadline", label: "Registration deadline", kind: "registration", deadline: true },
  { key: "ideaDeadline", label: "Idea submission", kind: "application", deadline: true },
  { key: "devStartAt", label: "Development starts", kind: "milestone", deadline: false },
  { key: "startAt", label: "Hackathon starts", kind: "event", deadline: false },
  { key: "endAt", label: "Hackathon ends", kind: "event", deadline: false },
  { key: "submissionDeadline", label: "Final submission", kind: "submission", deadline: true },
  { key: "resultsAt", label: "Results announced", kind: "results", deadline: false },
] as const;

export type DateFieldKey = (typeof DATE_FIELDS)[number]["key"];
export type EventKind = (typeof DATE_FIELDS)[number]["kind"] | "meeting" | "task";

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  registration: "Registration",
  application: "Application",
  milestone: "Milestone",
  event: "Hackathon",
  submission: "Submission",
  results: "Results",
  meeting: "Team meeting",
  task: "Task due",
};

export type CalEvent = {
  id: string;
  title: string;
  hackathonId: string | null;
  hackathonName: string | null;
  at: Date;
  kind: EventKind;
  isDeadline: boolean;
  completed: boolean;
  href: string;
};

type HackForEvents = Pick<Hackathon, "id" | "name" | "status" | DateFieldKey>;

export function hackathonEvents(h: HackForEvents, ctx: { teamRegistered: boolean; submitted: boolean }): CalEvent[] {
  const out: CalEvent[] = [];
  for (const f of DATE_FIELDS) {
    const at = h[f.key];
    if (!at) continue;
    const completed =
      (f.key === "registrationDeadline" && ctx.teamRegistered) ||
      (f.key === "submissionDeadline" && ctx.submitted) ||
      h.status === "completed" ||
      h.status === "withdrawn";
    out.push({
      id: `${h.id}:${f.key}`,
      title: f.label,
      hackathonId: h.id,
      hackathonName: h.name,
      at,
      kind: f.kind,
      isDeadline: f.deadline,
      completed,
      href: `/hackathons/${h.id}`,
    });
  }
  return out;
}

/* ───── registration math ───── */

export type RegLike = { userId: string; status: RegistrationStatus };

/**
 * A team is fully registered only when *every participating member* is registered.
 * Members who opted out (not_participating) are excluded; one registration never counts for the team.
 */
export function regStats(regs: RegLike[]) {
  const participating = regs.filter((r) => r.status !== "not_participating");
  const registered = participating.filter((r) => r.status === "registered");
  const pending = participating.filter((r) => r.status !== "registered");
  const total = participating.length;
  return {
    total,
    registered: registered.length,
    pending: pending.length,
    pendingUserIds: pending.map((r) => r.userId),
    percent: total === 0 ? 0 : Math.round((registered.length / total) * 100),
    complete: total > 0 && pending.length === 0,
  };
}

/* ───── datetime-local <-> instant in a timezone ───── */

/** Parses "2026-12-20T18:00" as wall-clock time in `tz`. Empty → null. */
export function parseLocal(v: string | null | undefined, tz: string): Date | null {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v);
  if (!m) return null;
  const [, y, mo, d, h = "23", mi = "59"] = m;
  return new Date(new TZDate(+y, +mo - 1, +d, +h, +mi, 0, tz).getTime());
}

export function toLocalInput(d: Date | null | undefined, tz: string) {
  if (!d) return "";
  const z = new TZDate(d, tz);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${z.getFullYear()}-${p(z.getMonth() + 1)}-${p(z.getDate())}T${p(z.getHours())}:${p(z.getMinutes())}`;
}
