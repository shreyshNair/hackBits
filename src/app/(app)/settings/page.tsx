import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getPrefs } from "@/lib/notify";
import { saveProfile, savePrefs, changePassword } from "@/actions/account";
import { fmt, TIMEZONES } from "@/lib/utils";
import { Panel, PanelHeader, PageHeader, Input, Select, Textarea, Check, Chip } from "@/components/ui";
import { ActionForm, FieldError, SubmitButton, ThemeToggle } from "@/components/client";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const db = await getDb();
  const [[u], prefs, emails] = await Promise.all([
    db.select().from(schema.users).where(eq(schema.users.id, user.id)),
    getPrefs(user.id),
    db
      .select({ id: schema.emailDeliveryLogs.id, subject: schema.emailDeliveryLogs.subject, status: schema.emailDeliveryLogs.status, attempts: schema.emailDeliveryLogs.attempts, createdAt: schema.emailDeliveryLogs.createdAt, lastError: schema.emailDeliveryLogs.lastError })
      .from(schema.emailDeliveryLogs)
      .where(eq(schema.emailDeliveryLogs.userId, user.id))
      .orderBy(desc(schema.emailDeliveryLogs.createdAt))
      .limit(15),
  ]);
  const tzs = TIMEZONES.includes(u.timezone) ? TIMEZONES : [u.timezone, ...TIMEZONES];

  return (
    <>
      <PageHeader title="Settings" sub="Your profile, timezone and how hackBits reminds you." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="Profile" />
          <ActionForm action={saveProfile} className="flex flex-col gap-3 p-4">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
              Name
              <Input name="name" defaultValue={u.name} required />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
              Timezone
              <Select name="timezone" defaultValue={u.timezone}>
                {tzs.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
              <span className="font-normal text-muted">All dates and reminder emails are shown in this timezone.</span>
            </label>
            <FieldError name="timezone" />
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
              Skills
              <Input name="skills" defaultValue={u.skills ?? ""} placeholder="e.g. React, ML, pitching" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
              GitHub
              <Input name="githubUrl" type="url" defaultValue={u.githubUrl ?? ""} placeholder="https://github.com/…" />
            </label>
            <FieldError name="githubUrl" />
            <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
              Bio
              <Textarea name="bio" defaultValue={u.bio ?? ""} className="min-h-[60px]" />
            </label>
            <p className="text-[13px] text-muted">Email: {u.email}</p>
            <SubmitButton pendingText="Saving…" className="self-start">Save profile</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel id="notifications" className="scroll-mt-12">
          <PanelHeader title="Reminders" sub="Reminders go only to people who still need to act, and stop once they do." />
          <ActionForm action={savePrefs} className="flex flex-col gap-1 p-4">
            <Check name="emailEnabled" label="Send reminders by email" hint={`To ${u.email}. In-app notifications are always on.`} defaultChecked={prefs.emailEnabled} />
            <div className="my-2 border-t border-line" />
            <Check name="registrationReminders" label="Registration deadlines" hint="When you haven't registered yet." defaultChecked={prefs.registrationReminders} />
            <Check name="submissionReminders" label="Submission deadlines" hint="When the project isn't submitted yet, with what's still missing." defaultChecked={prefs.submissionReminders} />
            <Check name="eventReminders" label="Event reminders" hint="Idea deadlines, hackathon start, results announcements." defaultChecked={prefs.eventReminders} />
            <Check name="teamReminders" label="Teammate updates" hint="Who on your team still hasn't registered; stalled tasks; nudges." defaultChecked={prefs.teamReminders} />
            <Check name="taskReminders" label="Task due dates" hint="Tasks assigned to you that are due soon or overdue." defaultChecked={prefs.taskReminders} />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
                Remind me (days before)
                <Input name="reminderDays" defaultValue={prefs.reminderDays.join(", ")} />
                <FieldError name="reminderDays" />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
                Final reminder (hours before)
                <Input name="finalReminderHours" type="number" min={0} max={48} defaultValue={prefs.finalReminderHours} />
                <span className="font-normal text-muted">0 turns it off.</span>
              </label>
            </div>
            <SubmitButton pendingText="Saving…" className="mt-3 self-start">Save reminders</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel>
          <PanelHeader title="Recent emails" sub="Delivery log for reminders sent to you." />
          <ul className="divide-y divide-line text-sm">
            {emails.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate">{e.subject}</span>
                  <span className="block text-[12px] text-muted">{fmt(e.createdAt, u.timezone, "d MMM, HH:mm")}{e.attempts > 1 ? ` · ${e.attempts} attempts` : ""}{e.lastError && e.status === "failed" ? ` · ${e.lastError.slice(0, 60)}` : ""}</span>
                </span>
                <Chip t={e.status === "sent" ? "ok" : e.status === "failed" ? "bad" : "neutral"}>{e.status}</Chip>
              </li>
            ))}
            {emails.length === 0 && <li className="px-4 py-4 text-muted">No emails sent to you yet.</li>}
          </ul>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel>
            <PanelHeader title="Appearance" />
            <div className="p-4"><ThemeToggle /></div>
          </Panel>
          <Panel>
            <PanelHeader title="Password" />
            <ActionForm action={changePassword} resetOnSuccess className="flex flex-col gap-3 p-4">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
                Current password
                <Input name="current" type="password" autoComplete="current-password" required />
              </label>
              <FieldError name="current" />
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
                New password
                <Input name="next" type="password" autoComplete="new-password" minLength={8} required />
              </label>
              <FieldError name="next" />
              <SubmitButton variant="secondary" pendingText="Changing…" className="self-start">Change password</SubmitButton>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </>
  );
}
