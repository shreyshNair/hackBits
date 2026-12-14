import {
  pgTable,
  pgEnum,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  customType,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType() {
    return "bytea";
  },
  fromDriver(value) {
    return Buffer.from(value as Uint8Array);
  },
});

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();

/* ───────────── enums ───────────── */

export const teamRole = pgEnum("team_role", ["owner", "admin", "member"]);
export const hackathonMode = pgEnum("hackathon_mode", ["online", "offline", "hybrid"]);
export const hackathonStatus = pgEnum("hackathon_status", [
  "interested",
  "applying",
  "registered",
  "building",
  "submitted",
  "completed",
  "withdrawn",
]);
export const registrationStatus = pgEnum("registration_status", [
  "not_started",
  "in_progress",
  "registered",
  "issue",
  "not_participating",
]);
export const eventType = pgEnum("event_type", ["meeting", "milestone", "custom"]);
export const taskPriority = pgEnum("task_priority", ["low", "medium", "high", "urgent"]);
export const taskStatus = pgEnum("task_status", ["backlog", "todo", "in_progress", "in_review", "done"]);
export const docKind = pgEnum("doc_kind", [
  "idea",
  "research",
  "documentation",
  "api",
  "note",
  "meeting",
  "decision",
]);
export const submissionStatus = pgEnum("submission_status", [
  "not_started",
  "in_progress",
  "ready_for_review",
  "submitted",
]);
export const resourceKind = pgEnum("resource_kind", [
  "invite_code",
  "team_code",
  "link",
  "discord",
  "whatsapp",
  "contact",
  "document",
  "other",
]);
export const emailStatus = pgEnum("email_status", ["queued", "sent", "failed"]);

/* ───────────── identity ───────────── */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    timezone: text("timezone").notNull().default("UTC"),
    bio: text("bio"),
    githubUrl: text("github_url"),
    skills: text("skills"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    // sha256 of the cookie token — the raw token never touches the database.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
    userAgent: text("user_agent"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* ───────────── teams ───────────── */

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  inviteEnabled: boolean("invite_enabled").notNull().default(true),
  maxMembers: integer("max_members").notNull().default(8),
  membersCanEdit: boolean("members_can_edit").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const teamMembers = pgTable(
  "team_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: teamRole("role").notNull().default("member"),
    joinedAt: ts("joined_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("team_members_uq").on(t.teamId, t.userId), index("team_members_user_idx").on(t.userId)],
);

/* ───────────── hackathons ───────────── */

export const hackathons = pgTable(
  "hackathons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    // basics
    name: text("name").notNull(),
    organizer: text("organizer"),
    websiteUrl: text("website_url"),
    registrationUrl: text("registration_url"),
    normalizedUrl: text("normalized_url"),
    description: text("description"),
    category: text("category"),
    mode: hackathonMode("mode").notNull().default("online"),
    location: text("location"),
    prizePool: text("prize_pool"),
    eligibility: text("eligibility"),
    teamSizeMin: integer("team_size_min"),
    teamSizeMax: integer("team_size_max"),
    status: hackathonStatus("status").notNull().default("interested"),
    // dates (absolute instants; rendered in each viewer's timezone)
    registrationOpensAt: ts("registration_opens_at"),
    registrationDeadline: ts("registration_deadline"),
    ideaDeadline: ts("idea_deadline"),
    devStartAt: ts("dev_start_at"),
    startAt: ts("start_at"),
    endAt: ts("end_at"),
    submissionDeadline: ts("submission_deadline"),
    resultsAt: ts("results_at"),
    // team info (sensitive — only ever rendered to team members)
    teamName: text("team_name"),
    teamInviteCode: text("team_invite_code"),
    teamRegistrationUrl: text("team_registration_url"),
    instructions: text("instructions"),
    // results
    result: text("result"),
    resultNotes: text("result_notes"),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("hackathons_team_idx").on(t.teamId),
    uniqueIndex("hackathons_team_url_uq").on(t.teamId, t.normalizedUrl),
    index("hackathons_reg_deadline_idx").on(t.registrationDeadline),
    index("hackathons_sub_deadline_idx").on(t.submissionDeadline),
  ],
);

/** One row per (hackathon, member): each member's independent registration record. */
export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: registrationStatus("status").notNull().default("not_started"),
    confirmedAt: ts("confirmed_at"),
    registrationRef: text("registration_ref"),
    notes: text("notes"),
    attachmentId: uuid("attachment_id"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("registrations_uq").on(t.hackathonId, t.userId), index("registrations_user_idx").on(t.userId)],
);

/** Internal team events: meetings, milestones. Hackathon dates are derived from the hackathon row. */
export const teamEvents = pgTable(
  "team_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    hackathonId: uuid("hackathon_id").references(() => hackathons.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    type: eventType("type").notNull().default("meeting"),
    startsAt: ts("starts_at").notNull(),
    endsAt: ts("ends_at"),
    description: text("description"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("team_events_team_idx").on(t.teamId, t.startsAt)],
);

/* ───────────── projects ───────────── */

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .unique()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  name: text("name"),
  problemStatement: text("problem_statement"),
  solution: text("solution"),
  description: text("description"),
  techStack: text("tech_stack"),
  repoUrl: text("repo_url"),
  deployUrl: text("deploy_url"),
  presentationUrl: text("presentation_url"),
  demoVideoUrl: text("demo_video_url"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    priority: taskPriority("priority").notNull().default("medium"),
    status: taskStatus("status").notNull().default("todo"),
    dueAt: ts("due_at"),
    position: integer("position").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    completedAt: ts("completed_at"),
  },
  (t) => [index("tasks_project_idx").on(t.projectId), index("tasks_assignee_idx").on(t.assigneeId)],
);

export const taskComments = pgTable(
  "task_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("task_comments_task_idx").on(t.taskId)],
);

export const projectDocs = pgTable(
  "project_docs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: docKind("kind").notNull().default("note"),
    title: text("title").notNull(),
    body: text("body"),
    url: text("url"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("project_docs_project_idx").on(t.projectId)],
);

/* ───────────── submissions ───────────── */

export const submissions = pgTable("submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  hackathonId: uuid("hackathon_id")
    .notNull()
    .unique()
    .references(() => hackathons.id, { onDelete: "cascade" }),
  status: submissionStatus("status").notNull().default("not_started"),
  requirements: text("requirements"),
  submittedAt: ts("submitted_at"),
  submittedBy: uuid("submitted_by").references(() => users.id, { onDelete: "set null" }),
  submissionUrl: text("submission_url"),
  confirmation: text("confirmation"),
  finalNotes: text("final_notes"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const submissionItems = pgTable(
  "submission_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hackathonId: uuid("hackathon_id")
      .notNull()
      .references(() => hackathons.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    link: text("link"),
    done: boolean("done").notNull().default(false),
    assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
    dueAt: ts("due_at"),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("submission_items_hackathon_idx").on(t.hackathonId)],
);

/* ───────────── shared resources & files ───────────── */

export const resources = pgTable(
  "resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    hackathonId: uuid("hackathon_id").references(() => hackathons.id, { onDelete: "cascade" }),
    kind: resourceKind("kind").notNull().default("link"),
    label: text("label").notNull(),
    value: text("value"),
    url: text("url"),
    notes: text("notes"),
    attachmentId: uuid("attachment_id"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("resources_team_idx").on(t.teamId), index("resources_hackathon_idx").on(t.hackathonId)],
);

/** Files are stored in Postgres and only served through an authenticated, team-checked route. */
export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("attachments_entity_idx").on(t.entityType, t.entityId), index("attachments_team_idx").on(t.teamId)],
);

/* ───────────── notifications ───────────── */

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
    hackathonId: uuid("hackathon_id").references(() => hackathons.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const notificationPreferences = pgTable("notification_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  emailEnabled: boolean("email_enabled").notNull().default(true),
  registrationReminders: boolean("registration_reminders").notNull().default(true),
  submissionReminders: boolean("submission_reminders").notNull().default(true),
  eventReminders: boolean("event_reminders").notNull().default(true),
  teamReminders: boolean("team_reminders").notNull().default(true),
  taskReminders: boolean("task_reminders").notNull().default(true),
  /** Days before a deadline to remind, e.g. [7,3,1]. */
  reminderDays: jsonb("reminder_days").$type<number[]>().notNull().default([7, 3, 1]),
  /** Final reminder, hours before a deadline. 0 disables it. */
  finalReminderHours: integer("final_reminder_hours").notNull().default(6),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Idempotency ledger: a reminder key is claimed exactly once, even under concurrent cron runs. */
export const reminderLog = pgTable(
  "reminder_log",
  {
    key: text("key").primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [index("reminder_log_user_idx").on(t.userId)],
);

export const emailDeliveryLogs = pgTable(
  "email_delivery_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    kind: text("kind").notNull(),
    dedupeKey: text("dedupe_key").unique(),
    status: emailStatus("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    providerId: text("provider_id"),
    html: text("html").notNull(),
    text: text("text").notNull(),
    nextAttemptAt: ts("next_attempt_at"),
    sentAt: ts("sent_at"),
    createdAt: createdAt(),
  },
  (t) => [index("email_logs_status_idx").on(t.status, t.nextAttemptAt), index("email_logs_user_idx").on(t.userId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: uuid("entity_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_team_idx").on(t.teamId, t.createdAt), index("audit_logs_action_idx").on(t.userId, t.action, t.createdAt)],
);

/* Future integrations (Google Calendar, Discord, Slack…) hang off this table without schema churn. */
export const integrations = pgTable(
  "integrations",
  {
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    enabled: boolean("enabled").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.provider] })],
);

export type User = typeof users.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type Hackathon = typeof hackathons.$inferSelect;
export type Registration = typeof registrations.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type TeamRole = (typeof teamRole.enumValues)[number];
export type RegistrationStatus = (typeof registrationStatus.enumValues)[number];
export type TaskStatus = (typeof taskStatus.enumValues)[number];
export type HackathonStatus = (typeof hackathonStatus.enumValues)[number];
