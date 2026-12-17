import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireActiveTeam, canManage } from "@/lib/team";
import { loadWorkspace, isLive } from "@/lib/queries";
import { appUrl } from "@/lib/server-utils";
import { fmt } from "@/lib/utils";
import { regenerateInvite, updateTeamSettings, changeRole, removeMember, leaveTeam } from "@/actions/team";
import { Panel, PanelHeader, PageHeader, Avatar, Chip, Input, Check, Select, Progress } from "@/components/ui";
import { ActionForm, SubmitButton, CopyButton, ConfirmButton, FlashToast } from "@/components/client";

export const metadata = { title: "Team" };

const ACTION_LABEL: Record<string, string> = {
  "team.create": "created the team",
  "team.join": "joined the team",
  "team.leave": "left the team",
  "team.invite.regenerate": "reset the invite link",
  "team.settings.update": "changed team settings",
  "team.member.role": "changed a member's role",
  "team.member.remove": "removed a member",
  "hackathon.create": "added a hackathon",
  "hackathon.update": "edited a hackathon",
  "hackathon.delete": "deleted a hackathon",
  "hackathon.status": "changed a hackathon's status",
  "registration.update": "updated their registration",
  "nudge.sent": "sent a registration reminder",
  "resource.create": "added a code or link",
  "resource.delete": "deleted a code or link",
  "task.create": "created a task",
  "task.delete": "deleted a task",
  "project.update": "updated a project",
  "submission.update": "updated a submission",
};

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ created?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireActiveTeam();
  const tz = ctx.user.timezone;
  const { members, hackathons, allTasks, nameOf } = await loadWorkspace(ctx.team.id);
  const db = await getDb();
  const [users, log] = await Promise.all([
    db.select({ id: schema.users.id, bio: schema.users.bio, skills: schema.users.skills, githubUrl: schema.users.githubUrl }).from(schema.users).where(inArray(schema.users.id, members.map((m) => m.id))),
    db.select().from(schema.auditLogs).where(eq(schema.auditLogs.teamId, ctx.team.id)).orderBy(desc(schema.auditLogs.createdAt)).limit(25),
  ]);
  const profile = new Map(users.map((u) => [u.id, u]));
  const manage = canManage(ctx.role);
  const inviteLink = appUrl(`/join/${ctx.team.inviteCode}`);
  const live = hackathons.filter((h) => isLive(h.status));
  const now = new Date();

  return (
    <>
      {sp.created && <FlashToast message="Team created. Share the invite link with your teammates." />}
      <PageHeader title="Team" sub={`${ctx.team.name} · ${members.length} of ${ctx.team.maxMembers} seats`} />
      {sp.error === "owner-cannot-leave" && (
        <p className="mb-4 rounded-[var(--radius-control)] bg-bad-soft px-3 py-2 text-sm text-bad">Owners can&apos;t leave. Transfer ownership to someone else first.</p>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel>
            <PanelHeader title="Invite teammates" sub="Anyone with this link or code can join while invites are on." />
            <div className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <code className="max-w-full truncate rounded-md bg-sunken px-2.5 py-1.5 text-[13px]">{inviteLink}</code>
                <CopyButton value={inviteLink} label="Copy link" />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Code</span>
                <code className="rounded-md bg-sunken px-2 py-1 text-[14px] font-bold tracking-[0.12em]">{ctx.team.inviteCode}</code>
                <CopyButton value={ctx.team.inviteCode} />
                {!ctx.team.inviteEnabled && <Chip t="bad">Invites are off</Chip>}
                {manage && (
                  <form action={regenerateInvite} className="ml-auto">
                    <input type="hidden" name="teamId" value={ctx.team.id} />
                    <ConfirmButton variant="ghost" size="sm" message="Reset the invite code? The old link will stop working.">Reset code</ConfirmButton>
                  </form>
                )}
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Members" />
            <ul className="divide-y divide-line">
              {members.map((m) => {
                const regs = live.map((h) => h.roster.find((r) => r.id === m.id)?.status).filter((s) => s && s !== "not_participating");
                const reg = regs.filter((s) => s === "registered").length;
                const mt = allTasks.filter((t) => t.assigneeId === m.id);
                const open = mt.filter((t) => t.status !== "done").length;
                const over = mt.filter((t) => t.dueAt && t.dueAt < now && t.status !== "done").length;
                const p = profile.get(m.id);
                return (
                  <li key={m.id} className="flex flex-wrap items-start gap-3 px-4 py-4">
                    <Avatar id={m.id} name={m.name} size={36} />
                    <div className="min-w-[200px] flex-1">
                      <p className="font-semibold">
                        {m.name} {m.id === ctx.user.id && <span className="font-normal text-muted">(you)</span>}{" "}
                        <Chip t={m.role === "owner" ? "signal" : "neutral"} className="ml-1 capitalize">{m.role}</Chip>
                      </p>
                      <p className="text-[12.5px] text-muted">{m.email} · {m.timezone} · joined {fmt(m.joinedAt, tz, "d MMM yyyy")}</p>
                      {p?.skills && <p className="mt-1 text-[13px] text-ink-2">{p.skills}</p>}
                      {p?.bio && <p className="mt-0.5 text-[13px] text-muted">{p.bio}</p>}
                      {p?.githubUrl && <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="text-[12.5px] text-signal hover:underline">GitHub</a>}
                      <div className="mt-2 grid max-w-[360px] grid-cols-[88px_1fr_40px] items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                        <span>Registered</span>
                        <Progress value={regs.length ? (reg / regs.length) * 100 : 0} toneClass="bg-ok" label={`${m.name}: registered ${reg} of ${regs.length}`} />
                        <span className="text-right tabular-nums">{reg}/{regs.length}</span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-muted">{open} open task{open === 1 ? "" : "s"}{over ? <span className="text-bad"> · {over} overdue</span> : null}</p>
                    </div>
                    {ctx.role === "owner" && m.id !== ctx.user.id && (
                      <div className="flex items-center gap-2">
                        <form action={changeRole} className="flex items-center gap-1">
                          <input type="hidden" name="teamId" value={ctx.team.id} />
                          <input type="hidden" name="userId" value={m.id} />
                          <Select name="role" defaultValue={m.role} className="h-8 w-auto text-[13px]" aria-label={`Role for ${m.name}`}>
                            <option value="member">Member</option>
                            <option value="admin">Admin</option>
                            <option value="owner">Owner (transfer)</option>
                          </Select>
                          <ConfirmButton
                            variant="secondary"
                            size="sm"
                            message={`Make ${m.name} the owner? You become an admin and can't undo this without them.`}
                          >
                            Set
                          </ConfirmButton>
                        </form>
                      </div>
                    )}
                    {manage && m.id !== ctx.user.id && m.role !== "owner" && !(ctx.role === "admin" && m.role === "admin") && (
                      <form action={removeMember}>
                        <input type="hidden" name="teamId" value={ctx.team.id} />
                        <input type="hidden" name="userId" value={m.id} />
                        <ConfirmButton variant="ghost" size="sm" className="text-bad" message={`Remove ${m.name} from ${ctx.team.name}? They lose access immediately.`}>Remove</ConfirmButton>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Activity" sub="Important team actions are recorded here." />
            <ul className="divide-y divide-line text-sm">
              {log.map((l) => (
                <li key={l.id} className="flex items-baseline justify-between gap-3 px-4 py-2">
                  <span><b className="font-semibold">{(l.userId && nameOf.get(l.userId)) ?? "Someone"}</b> {ACTION_LABEL[l.action] ?? l.action}{l.meta && typeof l.meta.name === "string" ? ` (${l.meta.name})` : ""}</span>
                  <span className="shrink-0 text-[12px] text-muted">{fmt(l.createdAt, tz, "d MMM, HH:mm")}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <aside className="flex flex-col gap-6">
          {manage && (
            <Panel>
              <PanelHeader title="Team settings" />
              <ActionForm action={updateTeamSettings} className="flex flex-col gap-3 p-4">
                <input type="hidden" name="teamId" value={ctx.team.id} />
                <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
                  Team name
                  <Input name="name" defaultValue={ctx.team.name} required />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
                  Maximum members
                  <Input name="maxMembers" type="number" min={2} max={50} defaultValue={ctx.team.maxMembers} />
                </label>
                <Check name="inviteEnabled" label="Allow joining with the invite code" defaultChecked={ctx.team.inviteEnabled} />
                <Check name="membersCanEdit" label="Members can edit any hackathon" hint="Off: only the person who added it, admins and the owner." defaultChecked={ctx.team.membersCanEdit} />
                <SubmitButton pendingText="Saving…" className="self-start">Save settings</SubmitButton>
              </ActionForm>
            </Panel>
          )}
          {ctx.role !== "owner" && (
            <Panel className="p-4">
              <p className="t-section">Leave {ctx.team.name}</p>
              <p className="mt-1 mb-3 text-sm text-muted">You&apos;ll lose access to its hackathons and codes.</p>
              <form action={leaveTeam}>
                <input type="hidden" name="teamId" value={ctx.team.id} />
                <ConfirmButton variant="danger" size="sm" message={`Leave ${ctx.team.name}?`}>Leave team</ConfirmButton>
              </form>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
