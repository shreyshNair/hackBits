import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { requireActiveTeam } from "@/lib/team";
import { loadWorkspace, isLive } from "@/lib/queries";
import { countdown, fmt, urgencyOf, cn } from "@/lib/utils";
import { EVENT_KIND_LABEL, REG_STATUS } from "@/lib/domain";
import { Panel, PanelHeader, PageHeader, ButtonLink, RosterBar, Stat, UrgencyChip, Avatar, Progress, Empty, Chip } from "@/components/ui";

export const metadata = { title: "Dashboard" };

const DAY = 864e5;

export default async function Dashboard() {
  const ctx = await requireActiveTeam();
  const tz = ctx.user.timezone;
  const { hackathons, calEvents, members, allTasks } = await loadWorkspace(ctx.team.id);
  const now = new Date();
  const byId = new Map(hackathons.map((h) => [h.id, h]));

  const openDeadlines = calEvents.filter((e) => e.isDeadline && !e.completed && e.kind !== "task");
  const nextThree = openDeadlines.filter((e) => e.at > now).slice(0, 3);
  const live = hackathons.filter((h) => isLive(h.status));

  /* ───── deadline intelligence ───── */
  type Flag = { id: string; tone: "bad" | "warn"; text: React.ReactNode; href: string };
  const flags: Flag[] = [];
  for (const h of live) {
    const rd = h.registrationDeadline;
    if (rd && !h.regStats.complete) {
      const names = h.roster.filter((r) => h.regStats.pendingUserIds.includes(r.id)).map((r) => r.name.split(" ")[0]);
      if (rd < now)
        flags.push({ id: h.id + "r", tone: "bad", text: <>Registration for <b>{h.name}</b> closed with {names.join(", ")} still unregistered.</>, href: `/hackathons/${h.id}` });
      else if (rd.getTime() - now.getTime() < 7 * DAY)
        flags.push({
          id: h.id + "r",
          tone: rd.getTime() - now.getTime() < 2 * DAY ? "bad" : "warn",
          text: <><b>{h.name}</b>: waiting on {names.join(", ")} to register — closes in {countdown(rd, now)}.</>,
          href: `/hackathons/${h.id}`,
        });
    }
    const sd = h.submissionDeadline;
    if (sd && sd > now && !h.submitted && sd.getTime() - now.getTime() < 7 * DAY) {
      const open = h.items.filter((i) => !i.done).length;
      flags.push({
        id: h.id + "s",
        tone: sd.getTime() - now.getTime() < 2 * DAY ? "bad" : "warn",
        text: (
          <>
            <b>{h.name}</b> submission due in {countdown(sd, now)}
            {open ? ` — ${open} required item${open > 1 ? "s" : ""} still missing` : h.items.length === 0 ? " — no submission checklist yet" : ""}.
          </>
        ),
        href: `/hackathons/${h.id}/submission`,
      });
    }
    const start = h.devStartAt ?? h.startAt;
    if (start && !h.projectStarted && start.getTime() - now.getTime() < 5 * DAY && (!h.endAt || h.endAt > now))
      flags.push({ id: h.id + "p", tone: "warn", text: <><b>{h.name}</b> starts {start < now ? "— already underway" : `in ${countdown(start, now)}`} and the project hasn&apos;t been started.</>, href: `/hackathons/${h.id}/project` });
  }
  const overdueTasks = allTasks.filter((t) => t.dueAt && t.dueAt < now && t.status !== "done");

  /* ───── my to-dos ───── */
  const myPendingRegs = live
    .map((h) => ({ h, r: h.roster.find((x) => x.id === ctx.user.id) }))
    .filter(({ r }) => r && r.status !== "registered" && r.status !== "not_participating");
  const myTasks = allTasks
    .filter((t) => t.assigneeId === ctx.user.id && t.status !== "done")
    .sort((a, b) => (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity))
    .slice(0, 5);

  /* ───── summary ───── */
  const weekEnd = new Date(now.getTime() + 7 * DAY);
  const monthEnd = new Date(now.getTime() + 30 * DAY);
  const thisWeek = openDeadlines.filter((e) => e.at > now && e.at <= weekEnd).length;
  const thisMonth = openDeadlines.filter((e) => e.at > now && e.at <= monthEnd).length;
  const overdueApps = live.filter((h) => h.registrationDeadline && h.registrationDeadline < now && !h.regStats.complete).length;

  const upcoming = hackathons.filter((h) => h.startAt && h.startAt > now && isLive(h.status)).sort((a, b) => a.startAt!.getTime() - b.startAt!.getTime());
  const active = hackathons.filter((h) => h.status === "building" || (h.startAt && h.startAt <= now && (!h.endAt || h.endAt >= now) && isLive(h.status)));
  const completed = hackathons.filter((h) => h.status === "completed" || h.status === "submitted");

  if (hackathons.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" sub={`${ctx.team.name} · ${members.length} member${members.length === 1 ? "" : "s"}`} />
        <Panel>
          <Empty
            title="Add your team's first hackathon"
            action={
              <ButtonLink href="/hackathons/new">
                <Plus className="size-4" /> Add hackathon
              </ButtonLink>
            }
          >
            Paste the link someone shared in your group chat. hackBits will track each teammate&apos;s registration, the deadlines, and remind whoever still needs to act.
          </Empty>
        </Panel>
        {members.length < 2 && <InviteNudge code={ctx.team.inviteCode} />}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={`${ctx.team.name} — ${live.length} live hackathon${live.length === 1 ? "" : "s"}, times shown in ${tz}`}
        actions={
          <ButtonLink href="/hackathons/new">
            <Plus className="size-4" /> Add hackathon
          </ButtonLink>
        }
      />

      {/* Next three deadlines — the countdown strip */}
      <section aria-label="Next deadlines" className="rise mb-6 grid gap-3 md:grid-cols-3">
        {nextThree.length === 0 && (
          <Panel className="p-5 md:col-span-3">
            <p className="t-section">No open deadlines ahead</p>
            <p className="text-sm text-muted">Add dates to your hackathons to see countdowns here.</p>
          </Panel>
        )}
        {nextThree.map((e) => {
          const h = e.hackathonId ? byId.get(e.hackathonId) : undefined;
          const u = urgencyOf(e.at, tz, now);
          const kindLabel = EVENT_KIND_LABEL[e.kind];
          const showKind = !e.title.toLowerCase().startsWith(kindLabel.toLowerCase());
          return (
            <Link key={e.id} href={e.href} className="group block">
              <Panel className={cn("h-full p-4 transition-colors group-hover:border-line-strong", (u === "today" || u === "overdue") && "border-bad/50")}>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] text-muted">{showKind ? `${kindLabel} · ` : ""}{e.title}</p>
                  <UrgencyChip u={u} />
                </div>
                <p className={cn("t-count mt-2 text-[44px] leading-none", u === "today" ? "text-bad" : u === "soon" ? "text-warn" : "text-ink")}>
                  {countdown(e.at, now)}
                </p>
                <p className="mt-2 truncate font-semibold">{e.hackathonName}</p>
                <p className="text-[12.5px] text-muted">{fmt(e.at, tz, "EEE d MMM, HH:mm")}</p>
                {h && (
                  <div className="mt-3">
                    <RosterBar members={h.roster} />
                    <p className="mt-1.5 text-[12px] text-ink-2">
                      {h.regStats.registered}/{h.regStats.total} registered
                    </p>
                  </div>
                )}
              </Panel>
            </Link>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          {flags.length > 0 && (
            <Panel>
              <PanelHeader title="Needs attention" sub="Incomplete registrations, approaching submissions, unstarted projects" />
              <ul className="divide-y divide-line">
                {flags.map((f) => (
                  <li key={f.id}>
                    <Link href={f.href} className="flex items-start gap-3 px-4 py-3 text-sm hover:bg-sunken/60">
                      <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", f.tone === "bad" ? "text-bad" : "text-warn")} aria-hidden />
                      <span className="text-ink-2 [&_b]:font-semibold [&_b]:text-ink">{f.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-3 [&>*]:bg-surface">
            <Stat label="Hackathons tracked" value={hackathons.length} hint={`${live.length} live`} href="/hackathons" />
            <Stat label="Applications pending" value={hackathons.filter((h) => h.status === "interested" || h.status === "applying").length} href="/hackathons?status=applying" />
            <Stat label="Fully registered" value={hackathons.filter((h) => h.regStats.complete).length} hint={`${live.filter((h) => !h.regStats.complete).length} incomplete`} />
            <Stat label="Deadlines this week" value={thisWeek} hint={`${thisMonth} this month`} href="/calendar?view=agenda" />
            <Stat label="Active projects" value={hackathons.filter((h) => h.projectStarted && isLive(h.status)).length} href="/projects" />
            <Stat label="Submitted" value={hackathons.filter((h) => h.submitted).length} hint={overdueApps ? `${overdueApps} overdue application${overdueApps > 1 ? "s" : ""}` : undefined} />
          </Panel>

          <Panel>
            <PanelHeader title="Registration board" sub="One segment per teammate — green means registered" action={<Link href="/hackathons" className="text-[13px] font-medium text-signal hover:underline">All hackathons</Link>} />
            <ul className="divide-y divide-line">
              {live.slice(0, 8).map((h) => (
                <li key={h.id}>
                  <Link href={`/hackathons/${h.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-sunken/60 sm:grid-cols-[minmax(0,1.3fr)_minmax(140px,1fr)_auto]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{h.name}</p>
                      <p className="truncate text-[12.5px] text-muted">
                        {h.registrationDeadline ? `Registration closes ${fmt(h.registrationDeadline, tz, "d MMM, HH:mm")}` : "No registration deadline set"}
                      </p>
                    </div>
                    <RosterBar members={h.roster} showNames className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" />
                    <span className="text-right">
                      {h.regStats.complete ? <Chip t="ok">All registered</Chip> : <Chip t={h.regStats.registered ? "warn" : "neutral"}>{h.regStats.registered}/{h.regStats.total}</Chip>}
                    </span>
                  </Link>
                </li>
              ))}
              {live.length === 0 && <Empty title="No live hackathons">Completed and withdrawn hackathons are hidden here.</Empty>}
            </ul>
          </Panel>

          <div className="grid gap-6 md:grid-cols-2">
            <HackList title="Upcoming" items={upcoming.slice(0, 5)} tz={tz} when={(h) => (h.startAt ? `Starts ${fmt(h.startAt, tz, "d MMM")}` : "")} />
            <HackList title="Active now" items={active.slice(0, 5)} tz={tz} when={(h) => (h.submissionDeadline ? `Submit by ${fmt(h.submissionDeadline, tz, "d MMM, HH:mm")}` : "In progress")} />
            <HackList title="Recently added" items={hackathons.slice(0, 5)} tz={tz} when={(h) => `Added ${fmt(h.createdAt, tz, "d MMM")}`} />
            <HackList title="Submitted & completed" items={completed.slice(0, 5)} tz={tz} when={(h) => h.result ?? (h.submission?.submittedAt ? `Submitted ${fmt(h.submission.submittedAt, tz, "d MMM")}` : "Completed")} />
          </div>
        </div>

        <aside className="flex flex-col gap-6">
          <Panel>
            <PanelHeader title="Your to-dos" />
            <ul className="divide-y divide-line text-sm">
              {myPendingRegs.map(({ h, r }) => (
                <li key={h.id}>
                  <Link href={`/hackathons/${h.id}#registration`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-sunken/60">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">Register for {h.name}</span>
                      <span className="block text-[12.5px] text-muted">{REG_STATUS[r!.status as keyof typeof REG_STATUS]}</span>
                    </span>
                    {h.registrationDeadline && <UrgencyChip u={urgencyOf(h.registrationDeadline, tz, now)} />}
                  </Link>
                </li>
              ))}
              {myTasks.map((t) => {
                const h = hackathons.find((x) => x.project?.id === t.projectId);
                return (
                  <li key={t.id}>
                    <Link href={`/hackathons/${h?.id}/tasks?task=${t.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-sunken/60">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{t.title}</span>
                        <span className="block truncate text-[12.5px] text-muted">{h?.name}</span>
                      </span>
                      {t.dueAt && <UrgencyChip u={urgencyOf(t.dueAt, tz, now)} />}
                    </Link>
                  </li>
                );
              })}
              {myPendingRegs.length + myTasks.length === 0 && <li className="px-4 py-4 text-muted">You&apos;re all caught up.</li>}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Team overview" sub={`${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"}`} />
            <ul className="divide-y divide-line">
              {members.map((m) => {
                const regs = live.map((h) => h.roster.find((r) => r.id === m.id)?.status).filter((s) => s && s !== "not_participating");
                const done = regs.filter((s) => s === "registered").length;
                const mt = allTasks.filter((t) => t.assigneeId === m.id);
                const mtDone = mt.filter((t) => t.status === "done").length;
                const mOver = mt.filter((t) => t.dueAt && t.dueAt < now && t.status !== "done").length;
                return (
                  <li key={m.id} className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar id={m.id} name={m.name} />
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{m.name}</p>
                      {mOver > 0 && <Chip t="bad">{mOver} overdue</Chip>}
                    </div>
                    <div className="mt-2.5 grid grid-cols-[88px_1fr_40px] items-center gap-x-2 gap-y-1.5 text-[12.5px] text-muted">
                      <span>Registered</span>
                      <Progress value={regs.length ? (done / regs.length) * 100 : 0} toneClass="bg-ok" />
                      <span className="text-right tabular-nums">{done}/{regs.length}</span>
                      <span>Tasks done</span>
                      <Progress value={mt.length ? (mtDone / mt.length) * 100 : 0} />
                      <span className="text-right tabular-nums">{mtDone}/{mt.length}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
          {members.length < 2 && <InviteNudge code={ctx.team.inviteCode} />}
        </aside>
      </div>
    </>
  );
}

function HackList<T extends { id: string; name: string; status: string }>({
  title,
  items,
  when,
}: {
  title: string;
  items: T[];
  tz: string;
  when: (h: T) => string;
}) {
  return (
    <Panel>
      <PanelHeader title={title} />
      <ul className="divide-y divide-line text-sm">
        {items.map((h) => (
          <li key={h.id}>
            <Link href={`/hackathons/${h.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-sunken/60">
              <span className="truncate font-medium">{h.name}</span>
              <span className="shrink-0 text-[12.5px] text-muted">{when(h)}</span>
            </Link>
          </li>
        ))}
        {items.length === 0 && <li className="px-4 py-3 text-muted">Nothing here yet.</li>}
      </ul>
    </Panel>
  );
}

function InviteNudge({ code }: { code: string }) {
  return (
    <Panel className="mt-6 p-4 xl:mt-0">
      <p className="t-section">Invite your teammates</p>
      <p className="mt-1 text-sm text-muted">Registration tracking works when everyone is in the workspace.</p>
      <ButtonLink href="/team" variant="secondary" size="sm" className="mt-3">
        Get invite link ({code.slice(0, 3)}…)
      </ButtonLink>
    </Panel>
  );
}
