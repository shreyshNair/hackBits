import { requireHackathonAccess } from "@/lib/team";
import { loadWorkspace } from "@/lib/queries";
import { saveSubmission, addSubmissionItem, toggleSubmissionItem, deleteSubmissionItem, seedSubmissionItems } from "@/actions/project";
import { fmt, urgencyOf, countdown, cn } from "@/lib/utils";
import { SUB_STATUS } from "@/lib/domain";
import { ActionForm, ConfirmButton, FieldError, SubmitButton } from "@/components/client";
import { Panel, PanelHeader, Input, Select, Textarea, Chip, UrgencyChip, Progress, Avatar, Empty } from "@/components/ui";

export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireHackathonAccess(id);
  const tz = ctx.user.timezone;
  const { hackathons, members, nameOf } = await loadWorkspace(ctx.team.id);
  const h = hackathons.find((x) => x.id === id)!;
  const sub = h.submission;
  const now = new Date();
  const done = h.items.filter((i) => i.done).length;
  const items = [...h.items].sort((a, b) => a.position - b.position || a.createdAt.getTime() - b.createdAt.getTime());

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="flex min-w-0 flex-col gap-6">
        <Panel>
          <PanelHeader
            title="Submission checklist"
            sub={h.submissionDeadline ? `Final deadline ${fmt(h.submissionDeadline, tz, "EEE d MMM, HH:mm")}${h.submissionDeadline > now && !h.submitted ? ` — ${countdown(h.submissionDeadline, now)} left` : ""}` : "No submission deadline set"}
            action={h.submissionDeadline ? <UrgencyChip u={urgencyOf(h.submissionDeadline, tz, now, h.submitted)} /> : undefined}
          />
          {items.length > 0 && (
            <div className="px-4 pt-3">
              <p className="text-[13px] text-muted">{done} of {items.length} requirements complete</p>
              <Progress value={(done / items.length) * 100} toneClass="bg-ok" className="mt-1.5" />
            </div>
          )}
          <ul className="mt-2 divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex items-start gap-3 px-4 py-3">
                <form action={toggleSubmissionItem}>
                  <input type="hidden" name="hackathonId" value={id} />
                  <input type="hidden" name="itemId" value={i.id} />
                  <input type="hidden" name="done" value={String(!i.done)} />
                  <button
                    className={cn("mt-0.5 grid size-5 place-items-center rounded-md border-2 text-[12px] font-bold", i.done ? "border-ok bg-ok text-white" : "border-line-strong hover:border-signal")}
                    aria-label={i.done ? `Mark ${i.title} as not done` : `Mark ${i.title} as done`}
                  >
                    {i.done ? "✓" : ""}
                  </button>
                </form>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", i.done && "text-muted line-through")}>{i.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                    {i.assigneeId && (
                      <span className="inline-flex items-center gap-1"><Avatar id={i.assigneeId} name={nameOf.get(i.assigneeId) ?? "?"} size={18} />{nameOf.get(i.assigneeId)}</span>
                    )}
                    {i.dueAt && <span className="inline-flex items-center gap-1.5">due {fmt(i.dueAt, tz, "d MMM, HH:mm")} <UrgencyChip u={urgencyOf(i.dueAt, tz, now, i.done)} /></span>}
                    {i.link && <a href={i.link} target="_blank" rel="noopener noreferrer" className="text-signal hover:underline">link</a>}
                    {i.notes && <span>{i.notes}</span>}
                  </div>
                </div>
                <form action={deleteSubmissionItem}>
                  <input type="hidden" name="hackathonId" value={id} />
                  <input type="hidden" name="itemId" value={i.id} />
                  <ConfirmButton
                    message={`Remove “${i.title}” from the checklist? This can’t be undone.`}
                    variant="ghost"
                    size="sm"
                    className="h-auto px-1 text-[12px] text-muted hover:text-bad"
                    aria-label={`Remove ${i.title}`}
                  >
                    Remove
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
          {items.length === 0 && (
            <Empty
              title="No requirements yet"
              action={
                <form action={seedSubmissionItems}>
                  <input type="hidden" name="hackathonId" value={id} />
                  <SubmitButton variant="secondary" size="sm" pendingText="Adding…">Add the usual six (repo, demo, slides…)</SubmitButton>
                </form>
              }
            >
              List everything the organizers want, assign an owner to each, and reminders will chase what&apos;s missing.
            </Empty>
          )}
          <div className="border-t border-line p-4">
            <ActionForm action={addSubmissionItem} resetOnSuccess className="grid gap-2 sm:grid-cols-[1fr_150px_170px_auto] sm:items-end">
              <input type="hidden" name="hackathonId" value={id} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="si-title" className="text-[13px] font-medium text-ink-2">Requirement</label>
                <Input id="si-title" name="title" placeholder="e.g. 3-minute demo video" required />
                <FieldError name="title" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="si-who" className="text-[13px] font-medium text-ink-2">Owner</label>
                <Select id="si-who" name="assigneeId" defaultValue="">
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="si-due" className="text-[13px] font-medium text-ink-2">Due</label>
                <Input id="si-due" name="dueAt" type="datetime-local" />
              </div>
              <SubmitButton variant="secondary" pendingText="Adding…">Add</SubmitButton>
            </ActionForm>
          </div>
        </Panel>
      </div>

      <aside>
        <Panel>
          <PanelHeader title="Final submission" action={<Chip t={sub?.status === "submitted" ? "ok" : sub?.status === "ready_for_review" ? "signal" : "neutral"}>{SUB_STATUS[sub?.status ?? "not_started"]}</Chip>} />
          {sub?.status === "submitted" && (
            <div className="border-b border-line bg-ok-soft px-4 py-3 text-sm">
              <p className="font-semibold text-ok">Submitted {fmt(sub.submittedAt, tz, "EEE d MMM yyyy, HH:mm")}</p>
              {sub.submittedBy && <p className="text-ink-2">Recorded by {nameOf.get(sub.submittedBy) ?? "a former member"}</p>}
            </div>
          )}
          <ActionForm action={saveSubmission} className="flex flex-col gap-3 p-4">
            <input type="hidden" name="hackathonId" value={id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="s-status" className="text-[13px] font-medium text-ink-2">Status</label>
              <Select id="s-status" name="status" defaultValue={sub?.status ?? "not_started"}>
                {Object.entries(SUB_STATUS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </Select>
              <p className="text-[12.5px] text-muted">Choosing “Submitted” records the time and notifies the team.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="s-req" className="text-[13px] font-medium text-ink-2">Organizer requirements</label>
              <Textarea id="s-req" name="requirements" defaultValue={sub?.requirements ?? ""} placeholder="Paste the submission rules here" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="s-url" className="text-[13px] font-medium text-ink-2">Final submission link</label>
              <Input id="s-url" name="submissionUrl" type="url" defaultValue={sub?.submissionUrl ?? ""} placeholder="https://…" />
              <FieldError name="submissionUrl" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="s-conf" className="text-[13px] font-medium text-ink-2">Confirmation (ID or email subject)</label>
              <Input id="s-conf" name="confirmation" defaultValue={sub?.confirmation ?? ""} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="s-notes" className="text-[13px] font-medium text-ink-2">Final notes</label>
              <Textarea id="s-notes" name="finalNotes" defaultValue={sub?.finalNotes ?? ""} />
            </div>
            <SubmitButton pendingText="Saving…">Save submission</SubmitButton>
          </ActionForm>
        </Panel>
      </aside>
    </div>
  );
}
