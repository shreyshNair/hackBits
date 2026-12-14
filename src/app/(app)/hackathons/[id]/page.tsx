import { FileText, Paperclip } from "lucide-react";
import { requireHackathonAccess, canManage } from "@/lib/team";
import { loadWorkspace } from "@/lib/queries";
import { getDb, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { fmt, urgencyOf, countdown, cn } from "@/lib/utils";
import { DATE_FIELDS, REG_STATUS, RESOURCE_KIND, toLocalInput } from "@/lib/domain";
import { Panel, PanelHeader, Chip, RosterBar, UrgencyChip, Avatar, Progress, regTone, Empty } from "@/components/ui";
import { FlashToast, SecretValue, CopyButton } from "@/components/client";
import { RegistrationForm, NudgeButton } from "@/components/registration";
import { ResourceForm, ResourceDelete } from "@/components/resources";

export default async function HackathonOverview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  const ctx = await requireHackathonAccess(id);
  const tz = ctx.user.timezone;
  const { hackathons } = await loadWorkspace(ctx.team.id);
  const h = hackathons.find((x) => x.id === id)!;
  const now = new Date();
  const db = await getDb();
  const resources = await db
    .select()
    .from(schema.resources)
    .where(and(eq(schema.resources.teamId, ctx.team.id), eq(schema.resources.hackathonId, id)));
  const me = h.roster.find((r) => r.id === ctx.user.id);
  const s = h.regStats;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      {created && <FlashToast message="Hackathon added. Everyone on the team now has a registration row." />}
      <div className="flex min-w-0 flex-col gap-6">
        {/* Registration checklist */}
        <Panel id="registration">
          <PanelHeader
            title="Registration checklist"
            sub={
              s.complete
                ? "Everyone participating has confirmed registration."
                : `${s.registered} of ${s.total} registered — the team counts as registered only when everyone participating is.`
            }
            action={s.complete ? <Chip t="ok">Fully registered</Chip> : <Chip t={s.registered ? "warn" : "neutral"}>{s.percent}%</Chip>}
          />
          <div className="px-4 pt-4">
            <RosterBar members={h.roster} showNames />
            {h.registrationDeadline && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
                Registration closes {fmt(h.registrationDeadline, tz, "EEE d MMM yyyy, HH:mm")}
                <UrgencyChip u={urgencyOf(h.registrationDeadline, tz, now, s.complete)} />
                {h.registrationDeadline > now && !s.complete && <span className="text-muted">({countdown(h.registrationDeadline, now)} left)</span>}
              </p>
            )}
          </div>
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-y border-line text-left text-[12.5px] text-muted">
                  <th className="px-4 py-2 font-medium">Member</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Confirmation</th>
                  <th className="px-4 py-2 text-right font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {h.roster.map((r) => (
                  <tr key={r.id} className={cn(r.id === ctx.user.id && "bg-signal-soft/40")}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar id={r.id} name={r.name} />
                        <span className="font-medium">{r.name}{r.id === ctx.user.id && <span className="ml-1 text-muted">(you)</span>}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Chip t={regTone[r.status as keyof typeof regTone]}>{REG_STATUS[r.status as keyof typeof REG_STATUS]}</Chip>
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-ink-2">
                      {r.reg?.confirmedAt && <p>{fmt(r.reg.confirmedAt, tz, "d MMM, HH:mm")}</p>}
                      {r.reg?.registrationRef && <p className="text-muted">ID: {r.reg.registrationRef}</p>}
                      {r.reg?.notes && <p className="max-w-[36ch] text-muted">{r.reg.notes}</p>}
                      {r.reg?.attachmentId && (
                        <a href={`/api/files/${r.reg.attachmentId}`} target="_blank" className="inline-flex items-center gap-1 text-signal hover:underline">
                          <Paperclip className="size-3" /> Proof
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.id !== ctx.user.id && r.status !== "registered" && r.status !== "not_participating" && <NudgeButton hackathonId={id} userId={r.id} name={r.name.split(" ")[0]} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {me && (
            <div className="border-t border-line p-4">
              <p className="t-section mb-3">Update your registration</p>
              <RegistrationForm
                key={`${me.status}:${me.reg?.updatedAt?.getTime() ?? 0}`}
                hackathonId={id}
                current={{
                  status: me.status,
                  registrationRef: me.reg?.registrationRef ?? "",
                  notes: me.reg?.notes ?? "",
                  confirmedAt: toLocalInput(me.reg?.confirmedAt, tz),
                }}
                registrationUrl={h.registrationUrl}
              />
            </div>
          )}
        </Panel>

        {/* Details */}
        <Panel>
          <PanelHeader title="About this hackathon" />
          <dl className="grid gap-x-6 gap-y-4 p-4 text-sm sm:grid-cols-2">
            {h.description && (
              <div className="sm:col-span-2">
                <dt className="text-[12.5px] text-muted">Description</dt>
                <dd className="mt-0.5 whitespace-pre-line text-ink-2">{h.description}</dd>
              </div>
            )}
            {h.eligibility && (
              <div className="sm:col-span-2">
                <dt className="text-[12.5px] text-muted">Eligibility</dt>
                <dd className="mt-0.5 whitespace-pre-line text-ink-2">{h.eligibility}</dd>
              </div>
            )}
            <Detail label="Team size" value={h.teamSizeMin || h.teamSizeMax ? `${h.teamSizeMin ?? 1}–${h.teamSizeMax ?? "?"} people` : null} />
            <Detail label="Prize pool" value={h.prizePool} />
            <Detail label="Website" value={h.websiteUrl} link />
            <Detail label="Registration link" value={h.registrationUrl} link />
            {h.instructions && (
              <div className="sm:col-span-2">
                <dt className="text-[12.5px] text-muted">Additional instructions</dt>
                <dd className="mt-0.5 whitespace-pre-line text-ink-2">{h.instructions}</dd>
              </div>
            )}
          </dl>
        </Panel>

        {/* Resources */}
        <Panel>
          <PanelHeader title="Codes, links & files" sub="Visible only to your team." />
          <ul className="divide-y divide-line">
            {h.teamInviteCode && (
              <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">Team invitation code</p>
                  <p className="text-[12.5px] text-muted">{h.teamName ? `Team “${h.teamName}”` : "From hackathon details"}</p>
                </div>
                <SecretValue value={h.teamInviteCode} />
              </li>
            )}
            {h.teamRegistrationUrl && (
              <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="font-medium">Team registration link</p>
                <span className="flex items-center gap-2">
                  <a className="max-w-[260px] truncate text-sm text-signal hover:underline" href={h.teamRegistrationUrl} target="_blank" rel="noopener noreferrer">{h.teamRegistrationUrl}</a>
                  <CopyButton value={h.teamRegistrationUrl} />
                </span>
              </li>
            )}
            {resources
              .filter((r) => !(r.kind === "team_code" && r.value === h.teamInviteCode))
              .map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{r.label}</p>
                    <p className="text-[12.5px] text-muted">{RESOURCE_KIND[r.kind]}{r.notes ? ` · ${r.notes}` : ""}</p>
                  </div>
                  <span className="flex flex-wrap items-center gap-2">
                    {r.value && (r.kind === "invite_code" || r.kind === "team_code" ? <SecretValue value={r.value} /> : <><span className="text-sm">{r.value}</span><CopyButton value={r.value} /></>)}
                    {r.url && <a className="max-w-[220px] truncate text-sm text-signal hover:underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.url}</a>}
                    {r.attachmentId && <a href={`/api/files/${r.attachmentId}`} target="_blank" className="inline-flex items-center gap-1 text-sm text-signal hover:underline"><FileText className="size-3.5" />File</a>}
                    {(r.createdBy === ctx.user.id || canManage(ctx.role)) && <ResourceDelete id={r.id} />}
                  </span>
                </li>
              ))}
            {!h.teamInviteCode && resources.length === 0 && <Empty title="No codes or links yet">Add the Discord invite, team code or organizer contact so nobody has to dig through chat.</Empty>}
          </ul>
          <div className="border-t border-line p-4">
            <ResourceForm hackathonId={id} />
          </div>
        </Panel>
      </div>

      <aside className="flex flex-col gap-6">
        <Panel>
          <PanelHeader title="Timeline" sub={`Times in ${tz}`} />
          <ol className="p-4">
            {DATE_FIELDS.filter((f) => h[f.key]).map((f) => {
              const at = h[f.key]!;
              const done = (f.key === "registrationDeadline" && s.complete) || (f.key === "submissionDeadline" && h.submitted);
              const past = at < now;
              return (
                <li key={f.key} className="relative border-l border-line pb-4 pl-4 last:pb-0">
                  <span className={cn("absolute top-1.5 -left-[5px] size-[9px] rounded-full border-2 border-surface", done ? "bg-ok" : past ? "bg-line-strong" : f.deadline ? "bg-signal" : "bg-muted")} />
                  <p className={cn("text-sm font-medium", past && !done && "text-muted")}>{f.label}</p>
                  <p className="text-[12.5px] text-muted">{fmt(at, tz, "EEE d MMM yyyy, HH:mm")}</p>
                  {f.deadline && <UrgencyChip u={urgencyOf(at, tz, now, done)} />}
                </li>
              );
            })}
            {DATE_FIELDS.every((f) => !h[f.key]) && <p className="text-sm text-muted">No dates yet. Add them under Edit details so reminders can run.</p>}
          </ol>
        </Panel>
        <Panel className="p-4">
          <p className="t-section">Project progress</p>
          <p className="mt-1 text-[13px] text-muted">{h.tasks.length ? `${h.taskDone} of ${h.tasks.length} tasks done` : "No tasks yet"}</p>
          <Progress className="mt-3" value={h.tasks.length ? (h.taskDone / h.tasks.length) * 100 : 0} />
          <p className="mt-4 t-section">Submission</p>
          <p className="mt-1 text-[13px] text-muted">
            {h.submitted ? `Submitted ${fmt(h.submission!.submittedAt, tz, "d MMM, HH:mm")}` : `${h.items.filter((i) => i.done).length} of ${h.items.length} requirements done`}
          </p>
          <Progress className="mt-3" toneClass="bg-ok" value={h.submitted ? 100 : h.items.length ? (h.items.filter((i) => i.done).length / h.items.length) * 100 : 0} />
        </Panel>
      </aside>
    </div>
  );
}

function Detail({ label, value, link }: { label: string; value: string | null | undefined; link?: boolean }) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <dt className="text-[12.5px] text-muted">{label}</dt>
      <dd className="mt-0.5 truncate">
        {link ? (
          <a href={value} target="_blank" rel="noopener noreferrer" className="text-signal hover:underline">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
