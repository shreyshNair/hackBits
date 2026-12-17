import { z } from "zod";

const opt = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const optUrl = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/[^\s]+$/i.test(v), "Enter a full URL starting with http:// or https://");

const optInt = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => (v === "" || v === undefined || v === null ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v > 0 && v < 1000), "Enter a whole number");

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  password: z.string().min(8, "Use at least 8 characters").max(200),
  timezone: z.string().max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password").max(200),
});

export const teamSchema = z.object({ name: z.string().trim().min(2, "Team name is too short").max(60) });
export const joinSchema = z.object({ code: z.string().trim().min(4).max(64) });

export const hackathonSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the hackathon name").max(160),
    organizer: opt(160),
    websiteUrl: optUrl,
    registrationUrl: optUrl,
    description: opt(5000),
    category: opt(80),
    mode: z.enum(["online", "offline", "hybrid"]).default("online"),
    location: opt(200),
    prizePool: opt(120),
    eligibility: opt(2000),
    teamSizeMin: optInt,
    teamSizeMax: optInt,
    status: z.enum(["interested", "applying", "registered", "building", "submitted", "completed", "withdrawn"]).default("interested"),
    registrationOpensAt: opt(20),
    registrationDeadline: opt(20),
    ideaDeadline: opt(20),
    devStartAt: opt(20),
    startAt: opt(20),
    endAt: opt(20),
    submissionDeadline: opt(20),
    resultsAt: opt(20),
    teamName: opt(120),
    teamInviteCode: opt(200),
    teamRegistrationUrl: optUrl,
    instructions: opt(5000),
    result: opt(200),
    resultNotes: opt(2000),
    allowDuplicate: z.coerce.boolean().optional(),
  })
  .refine((v) => !v.teamSizeMin || !v.teamSizeMax || v.teamSizeMin <= v.teamSizeMax, {
    message: "Minimum team size can't exceed the maximum",
    path: ["teamSizeMax"],
  });
export type HackathonInput = z.input<typeof hackathonSchema>;

export const registrationSchema = z.object({
  status: z.enum(["not_started", "in_progress", "registered", "issue", "not_participating"]),
  registrationRef: opt(200),
  notes: opt(1000),
  confirmedAt: opt(20),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Give the task a title").max(200),
  description: opt(5000),
  assigneeId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  status: z.enum(["backlog", "todo", "in_progress", "in_review", "done"]).default("todo"),
  dueAt: opt(20),
});

export const projectSchema = z.object({
  name: opt(160),
  problemStatement: opt(5000),
  solution: opt(5000),
  description: opt(10000),
  techStack: opt(500),
  repoUrl: optUrl,
  deployUrl: optUrl,
  presentationUrl: optUrl,
  demoVideoUrl: optUrl,
});

export const resourceSchema = z.object({
  kind: z.enum(["invite_code", "team_code", "link", "discord", "whatsapp", "contact", "document", "other"]),
  label: z.string().trim().min(1, "Add a label").max(120),
  value: opt(1000),
  url: optUrl,
  notes: opt(1000),
  hackathonId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
});

export const docSchema = z.object({
  kind: z.enum(["idea", "research", "documentation", "api", "note", "meeting", "decision"]),
  title: z.string().trim().min(1, "Add a title").max(200),
  body: opt(20000),
  url: optUrl,
});

export const submissionSchema = z.object({
  status: z.enum(["not_started", "in_progress", "ready_for_review", "submitted"]),
  requirements: opt(5000),
  submissionUrl: optUrl,
  confirmation: opt(500),
  finalNotes: opt(5000),
});

export const submissionItemSchema = z.object({
  title: z.string().trim().min(1, "Name the requirement").max(200),
  link: optUrl,
  assigneeId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  dueAt: opt(20),
  notes: opt(1000),
});

export const eventSchema = z.object({
  title: z.string().trim().min(1, "Add a title").max(160),
  type: z.enum(["meeting", "milestone", "custom"]).default("meeting"),
  startsAt: z.string().min(1, "Pick a date and time"),
  endsAt: opt(20),
  hackathonId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  description: opt(2000),
});

export const prefsSchema = z.object({
  emailEnabled: z.coerce.boolean(),
  registrationReminders: z.coerce.boolean(),
  submissionReminders: z.coerce.boolean(),
  eventReminders: z.coerce.boolean(),
  teamReminders: z.coerce.boolean(),
  taskReminders: z.coerce.boolean(),
  reminderDays: z
    .string()
    .transform((s) =>
      [...new Set(s.split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 60))].sort((a, b) => b - a),
    )
    .refine((a) => a.length > 0 && a.length <= 6, "Enter 1–6 day offsets, like 7, 3, 1"),
  finalReminderHours: z.coerce.number().int().min(0).max(48),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown timezone"),
  bio: opt(500),
  githubUrl: optUrl,
  skills: opt(300),
});

/** FormData → plain object (checkboxes absent = false handled by callers). */
export function formObject(fd: FormData) {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v;
  return o;
}

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; message?: string; data?: unknown } | null;

export function zodErrors(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    fieldErrors[k] ??= i.message;
  }
  return { ok: false, error: "Check the highlighted fields.", fieldErrors };
}
