import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireActiveTeam } from "@/lib/team";
import { loadWorkspace, isLive } from "@/lib/queries";
import { fmt, urgencyOf, countdown } from "@/lib/utils";
import { HACK_STATUS } from "@/lib/domain";
import { Panel, PageHeader, ButtonLink, RosterBar, UrgencyChip, Chip, Empty, Input, Select, Button } from "@/components/ui";

export const metadata = { title: "My Hackathons" };

type SP = { q?: string; status?: string; category?: string; deadline?: string; mode?: string; sort?: string; reg?: string };

export default async function HackathonsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await requireActiveTeam();
  const tz = ctx.user.timezone;
  const { hackathons } = await loadWorkspace(ctx.team.id);
  const now = new Date();
  const DAY = 864e5;

  const nextDeadline = (h: (typeof hackathons)[number]) =>
    [h.registrationDeadline, h.ideaDeadline, h.submissionDeadline].filter((d): d is Date => !!d && d > now).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;

  const categories = [...new Set(hackathons.map((h) => h.category).filter(Boolean))] as string[];
  const q = sp.q?.trim().toLowerCase();
  let list = hackathons.filter((h) => {
    if (q && ![h.name, h.organizer, h.category, h.location, h.description].some((v) => v?.toLowerCase().includes(q))) return false;
    if (sp.status === "live" && !isLive(h.status)) return false;
    if (sp.status && sp.status !== "live" && sp.status !== "all" && h.status !== sp.status) return false;
    if (!sp.status && !isLive(h.status) && h.status !== "submitted") return false;
    if (sp.category && h.category !== sp.category) return false;
    if (sp.mode && h.mode !== sp.mode) return false;
    if (sp.reg === "incomplete" && h.regStats.complete) return false;
    if (sp.reg === "complete" && !h.regStats.complete) return false;
    const nd = nextDeadline(h);
    if (sp.deadline === "week" && !(nd && nd.getTime() - now.getTime() <= 7 * DAY)) return false;
    if (sp.deadline === "month" && !(nd && nd.getTime() - now.getTime() <= 30 * DAY)) return false;
    if (sp.deadline === "overdue" && !(h.registrationDeadline && h.registrationDeadline < now && !h.regStats.complete)) return false;
    if (sp.deadline === "none" && nd) return false;
    return true;
  });
  const sort = sp.sort ?? "deadline";
  list = [...list].sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "added") return b.createdAt.getTime() - a.createdAt.getTime();
    if (sort === "start") return (a.startAt?.getTime() ?? Infinity) - (b.startAt?.getTime() ?? Infinity);
    return (nextDeadline(a)?.getTime() ?? Infinity) - (nextDeadline(b)?.getTime() ?? Infinity);
  });
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "sort");

  return (
    <>
      <PageHeader
        title="My Hackathons"
        sub="Everything your team is tracking. Search, filter by deadline, or find where registration is incomplete."
        actions={
          <ButtonLink href="/hackathons/new">
            <Plus className="size-4" /> Add hackathon
          </ButtonLink>
        }
      />
      <form className="mb-4 flex flex-wrap items-end gap-2" role="search">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input name="q" defaultValue={sp.q} placeholder="Search name, organizer, category…" className="pl-8" aria-label="Search hackathons" />
        </div>
        <Select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className="w-auto">
          <option value="">Live + submitted</option>
          <option value="live">Live only</option>
          <option value="all">All statuses</option>
          {Object.entries(HACK_STATUS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
        <Select name="deadline" defaultValue={sp.deadline ?? ""} aria-label="Deadline" className="w-auto">
          <option value="">Any deadline</option>
          <option value="week">Due within 7 days</option>
          <option value="month">Due within 30 days</option>
          <option value="overdue">Registration overdue</option>
          <option value="none">No upcoming deadline</option>
        </Select>
        <Select name="reg" defaultValue={sp.reg ?? ""} aria-label="Team registration" className="w-auto">
          <option value="">Any registration</option>
          <option value="incomplete">Registration incomplete</option>
          <option value="complete">Fully registered</option>
        </Select>
        {categories.length > 0 && (
          <Select name="category" defaultValue={sp.category ?? ""} aria-label="Category" className="w-auto">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        )}
        <Select name="mode" defaultValue={sp.mode ?? ""} aria-label="Format" className="w-auto">
          <option value="">Any format</option>
          <option value="online">Online</option>
          <option value="offline">In person</option>
          <option value="hybrid">Hybrid</option>
        </Select>
        <Select name="sort" defaultValue={sort} aria-label="Sort" className="w-auto">
          <option value="deadline">Next deadline</option>
          <option value="added">Recently added</option>
          <option value="start">Start date</option>
          <option value="name">Name</option>
        </Select>
        <Button variant="secondary" type="submit">Apply</Button>
        {filtered && (
          <Link href="/hackathons" className="px-2 text-[13px] text-muted hover:text-ink">
            Clear
          </Link>
        )}
      </form>

      <Panel>
        {list.length === 0 ? (
          hackathons.length === 0 ? (
            <Empty title="No hackathons yet" action={<ButtonLink href="/hackathons/new">Add your first hackathon</ButtonLink>}>
              Paste a link from your group chat. Everyone on the team will see it and can mark their own registration.
            </Empty>
          ) : (
            <Empty title="Nothing matches these filters">Try a different status or clear the filters.</Empty>
          )
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[12.5px] text-muted">
                  <th className="px-4 py-2.5 font-medium">Hackathon</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Next deadline</th>
                  <th className="w-[200px] px-3 py-2.5 font-medium">Team registration</th>
                  <th className="px-4 py-2.5 text-right font-medium">Project</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((h) => {
                  const nd = nextDeadline(h);
                  const ndLabel = nd === h.registrationDeadline ? "Registration" : nd === h.ideaDeadline ? "Idea" : "Submission";
                  return (
                    <tr key={h.id} className="group relative hover:bg-sunken/50">
                      <td className="px-4 py-3">
                        <Link href={`/hackathons/${h.id}`} className="font-semibold after:absolute after:inset-0">
                          {h.name}
                        </Link>
                        <p className="text-[12.5px] text-muted">
                          {[h.organizer, h.category, h.mode === "offline" ? h.location || "In person" : h.mode === "hybrid" ? "Hybrid" : "Online"].filter(Boolean).join(" · ")}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <Chip t={h.status === "submitted" || h.status === "completed" ? "ok" : h.status === "building" ? "signal" : "neutral"}>{HACK_STATUS[h.status]}</Chip>
                      </td>
                      <td className="px-3 py-3">
                        {nd ? (
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-[13px]">
                              {ndLabel} · <span className="tabular-nums">{countdown(nd, now)}</span>
                            </span>
                            <span className="flex items-center gap-2 text-[12px] text-muted">
                              {fmt(nd, tz, "d MMM, HH:mm")} <UrgencyChip u={urgencyOf(nd, tz, now)} />
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <RosterBar members={h.roster} />
                        <p className="mt-1 text-[12px] text-muted">
                          {h.regStats.complete ? "Everyone registered" : `${h.regStats.registered} of ${h.regStats.total} registered`}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right text-[12.5px] text-muted tabular-nums">
                        {h.tasks.length ? `${h.taskDone}/${h.tasks.length} tasks` : "Not started"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
