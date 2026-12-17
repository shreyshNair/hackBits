import Link from "next/link";
import { requireHackathonAccess, canManage } from "@/lib/team";
import { loadWorkspace } from "@/lib/queries";
import { toBoardTasks, taskDrawer } from "@/lib/task-view";
import { TaskBoard, NewTaskForm } from "@/components/task-board";
import { TaskDetail } from "@/components/task-detail";
import { Progress, Select, Button } from "@/components/ui";
import { cn } from "@/lib/utils";

type SP = { view?: string; task?: string; assignee?: string; priority?: string };

export default async function HackathonTasks({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireHackathonAccess(id);
  const { hackathons, members } = await loadWorkspace(ctx.team.id);
  const h = hackathons.find((x) => x.id === id)!;
  const view = sp.view === "list" ? "list" : "board";
  const now = new Date();

  const filtered = h.tasks.filter(
    (t) => (!sp.assignee || (sp.assignee === "none" ? !t.assigneeId : t.assigneeId === sp.assignee)) && (!sp.priority || t.priority === sp.priority),
  );
  const board = await toBoardTasks(filtered.map((t) => ({ ...t, hackathonId: h.id, hackathonName: h.name })));
  const drawer = await taskDrawer(sp.task, h.tasks, ctx.user.timezone);
  const defaultAssignee = sp.assignee && members.some((m) => m.id === sp.assignee) ? sp.assignee : undefined;
  const pct = h.tasks.length ? Math.round((h.taskDone / h.tasks.length) * 100) : 0;
  const overdue = h.tasks.filter((t) => t.dueAt && t.dueAt < now && t.status !== "done").length;
  const base = `/hackathons/${id}/tasks`;
  const closeParams = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "task" && v) as [string, string][]).toString();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="min-w-[220px] flex-1">
          <p className="text-[13px] text-muted">
            {h.taskDone} of {h.tasks.length} done · {pct}%{overdue ? <span className="text-bad"> · {overdue} overdue</span> : null}
          </p>
          <Progress value={pct} className="mt-1.5 max-w-[360px]" />
        </div>
        <div className="inline-flex rounded-[var(--radius-control)] border border-line bg-sunken p-0.5 text-sm">
          {(["board", "list"] as const).map((v) => (
            <Link key={v} href={`${base}?${new URLSearchParams({ ...(sp.assignee ? { assignee: sp.assignee } : {}), ...(sp.priority ? { priority: sp.priority } : {}), view: v })}`} aria-current={view === v ? "page" : undefined} className={cn("rounded-[5px] px-3 py-1 capitalize text-muted", view === v && "bg-surface font-semibold text-ink shadow-sm")}>
              {v === "board" ? "Kanban" : "List"}
            </Link>
          ))}
        </div>
        <form className="flex flex-wrap gap-2">
          <input type="hidden" name="view" value={view} />
          <Select name="assignee" defaultValue={sp.assignee ?? ""} aria-label="Filter by assignee" className="w-auto">
            <option value="">Everyone</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.id === ctx.user.id ? "Me" : m.name}</option>
            ))}
            <option value="none">Unassigned</option>
          </Select>
          <Select name="priority" defaultValue={sp.priority ?? ""} aria-label="Filter by priority" className="w-auto">
            <option value="">Any priority</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
          <Button variant="secondary">Filter</Button>
        </form>
        <NewTaskForm hackathonId={id} members={members} defaultAssignee={defaultAssignee} />
      </div>
      <TaskBoard tasks={board} members={members} tz={ctx.user.timezone} view={view} />
      {drawer && (
        <TaskDetail
          key={drawer.task.id}
          task={drawer.task}
          comments={drawer.comments}
          members={members}
          closeHref={`${base}${closeParams ? `?${closeParams}` : ""}`}
          canDelete={drawer.task.createdBy === ctx.user.id || canManage(ctx.role)}
        />
      )}
    </>
  );
}
