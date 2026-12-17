import Link from "next/link";
import { requireActiveTeam } from "@/lib/team";
import { loadWorkspace } from "@/lib/queries";
import { toBoardTasks } from "@/lib/task-view";
import { TaskBoard } from "@/components/task-board";
import { PageHeader, Select, Button, ButtonLink, Panel, Empty } from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tasks" };

type SP = { view?: string; who?: string; h?: string; due?: string };

export default async function TasksPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await requireActiveTeam();
  const { hackathons, members } = await loadWorkspace(ctx.team.id);
  const view = sp.view === "board" ? "board" : "list";
  const who = sp.who ?? "me";
  const now = new Date();
  const all = hackathons.flatMap((h) => h.tasks.map((t) => ({ ...t, hackathonId: h.id, hackathonName: h.name })));
  const filtered = all
    .filter((t) => who === "all" || (who === "me" ? t.assigneeId === ctx.user.id : t.assigneeId === who))
    .filter((t) => !sp.h || t.hackathonId === sp.h)
    .filter((t) => sp.due !== "overdue" || (t.dueAt && t.dueAt < now && t.status !== "done"))
    .filter((t) => sp.due !== "open" || t.status !== "done")
    .sort((a, b) => (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity));
  const board = await toBoardTasks(filtered);
  const q = (v: string) => `/tasks?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, x]) => x)), view: v })}`;
  const everyoneHref = `/tasks?${new URLSearchParams({ view, who: "all" })}`;

  return (
    <>
      <PageHeader title="Tasks" sub="Every task across your team's hackathons. Open one to edit or comment." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[var(--radius-control)] border border-line bg-sunken p-0.5 text-sm">
          {(["list", "board"] as const).map((v) => (
            <Link key={v} href={q(v)} aria-current={view === v ? "page" : undefined} className={cn("rounded-[5px] px-3 py-1 text-muted", view === v && "bg-surface font-semibold text-ink shadow-sm")}>
              {v === "board" ? "Kanban" : "List"}
            </Link>
          ))}
        </div>
        <form className="flex flex-wrap gap-2">
          <input type="hidden" name="view" value={view} />
          <Select name="who" defaultValue={who} aria-label="Assignee" className="w-auto">
            <option value="me">Assigned to me</option>
            <option value="all">Everyone</option>
            {members.filter((m) => m.id !== ctx.user.id).map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </Select>
          <Select name="h" defaultValue={sp.h ?? ""} aria-label="Hackathon" className="w-auto max-w-[220px]">
            <option value="">All hackathons</option>
            {hackathons.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </Select>
          <Select name="due" defaultValue={sp.due ?? ""} aria-label="Due" className="w-auto">
            <option value="">All tasks</option>
            <option value="open">Not completed</option>
            <option value="overdue">Overdue</option>
          </Select>
          <Button variant="secondary">Filter</Button>
        </form>
      </div>
      {all.length === 0 ? (
        <Panel>
          <Empty title="No tasks yet">Open a hackathon and add tasks on its Tasks tab.</Empty>
        </Panel>
      ) : filtered.length === 0 ? (
        <Panel>
          <Empty
            title="No tasks match this filter"
            action={
              <ButtonLink variant="secondary" href={everyoneHref}>
                {who === "all" ? "Clear filters" : "Show everyone's tasks"}
              </ButtonLink>
            }
          >
            Your team has {all.length} {all.length === 1 ? "task" : "tasks"}, but none match the current filter.
          </Empty>
        </Panel>
      ) : (
        <TaskBoard tasks={board} members={members} tz={ctx.user.timezone} view={view} showHackathon />
      )}
    </>
  );
}
