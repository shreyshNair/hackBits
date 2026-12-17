"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { moveTask, createTask } from "@/actions/project";
import { ActionForm, FieldError, SubmitButton } from "./client";
import { Avatar, Chip, Input, Select, Textarea, Button, UrgencyChip } from "./ui";
import { cn, urgencyOf, fmt } from "@/lib/utils";
import { TASK_STATUS } from "@/lib/domain";

export type BoardTask = {
  id: string;
  title: string;
  status: keyof typeof TASK_STATUS;
  priority: "low" | "medium" | "high" | "urgent";
  assigneeId: string | null;
  dueAt: string | null;
  hackathonId: string;
  hackathonName: string;
  comments: number;
};

const COLS = Object.keys(TASK_STATUS) as (keyof typeof TASK_STATUS)[];
const PRIO_TONE = { low: "neutral", medium: "neutral", high: "warn", urgent: "bad" } as const;

export function TaskBoard({
  tasks,
  members,
  tz,
  view,
  showHackathon,
}: {
  tasks: BoardTask[];
  members: { id: string; name: string }[];
  tz: string;
  view: "board" | "list";
  showHackathon?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(tasks, (state, { id, status }: { id: string; status: BoardTask["status"] }) =>
    state.map((t) => (t.id === id ? { ...t, status } : t)),
  );
  const [, start] = useTransition();
  const [dragOver, setDragOver] = useState<string | null>(null);
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  const now = new Date();

  const move = (id: string, status: BoardTask["status"]) =>
    start(async () => {
      setOptimistic({ id, status });
      const r = await moveTask(id, status);
      if (!r.ok) toast.error("Couldn't move that task.");
      router.refresh();
    });

  const openHref = (t: BoardTask) => {
    const p = new URLSearchParams(sp.toString());
    p.set("task", t.id);
    return showHackathon ? `/hackathons/${t.hackathonId}/tasks?task=${t.id}` : `${path}?${p.toString()}`;
  };

  const Meta = ({ t }: { t: BoardTask }) => {
    const due = t.dueAt ? new Date(t.dueAt) : null;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {t.priority !== "medium" && <Chip t={PRIO_TONE[t.priority]}>{t.priority}</Chip>}
        {due && <UrgencyChip u={urgencyOf(due, tz, now, t.status === "done")} />}
        {due && <span className="text-[11.5px] text-muted">{fmt(due, tz, "d MMM")}</span>}
        {t.comments > 0 && <span className="text-[11.5px] text-muted">{t.comments} comment{t.comments > 1 ? "s" : ""}</span>}
        <span className="ml-auto">{t.assigneeId ? <Avatar id={t.assigneeId} name={nameOf.get(t.assigneeId) ?? "?"} size={22} /> : <span className="text-[11.5px] text-muted">Unassigned</span>}</span>
      </div>
    );
  };

  if (view === "list") {
    return (
      <div className="relative overflow-x-auto rounded-[var(--radius-panel)] border border-line bg-surface">
        <table className="w-full min-w-[700px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[12.5px] text-muted">
              <th className="px-4 py-2 font-medium">Task</th>
              {showHackathon && <th className="px-3 py-2 font-medium">Hackathon</th>}
              <th className="px-3 py-2 font-medium">Assignee</th>
              <th className="px-3 py-2 font-medium">Priority</th>
              <th className="px-3 py-2 font-medium">Due</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {optimistic.map((t) => {
              const due = t.dueAt ? new Date(t.dueAt) : null;
              return (
                <tr key={t.id} className="hover:bg-sunken/50">
                  <td className="px-4 py-2.5">
                    <Link href={openHref(t)} className={cn("font-medium hover:underline", t.status === "done" && "text-muted line-through")}>{t.title}</Link>
                  </td>
                  {showHackathon && <td className="px-3 py-2.5 text-[12.5px] text-muted">{t.hackathonName}</td>}
                  <td className="px-3 py-2.5 text-[13px]">{t.assigneeId ? nameOf.get(t.assigneeId) : <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2.5"><Chip t={PRIO_TONE[t.priority]}>{t.priority}</Chip></td>
                  <td className="px-3 py-2.5">{due ? <span className="flex items-center gap-2 text-[12.5px]">{fmt(due, tz, "d MMM")}<UrgencyChip u={urgencyOf(due, tz, now, t.status === "done")} /></span> : <span className="text-muted">—</span>}</td>
                  <td className="px-4 py-2.5">
                    <Select aria-label={`Status of ${t.title}`} value={t.status} onChange={(e) => move(t.id, e.target.value as BoardTask["status"])} className="h-8 w-[140px] text-[13px]">
                      {COLS.map((c) => (
                        <option key={c} value={c}>{TASK_STATUS[c]}</option>
                      ))}
                    </Select>
                  </td>
                </tr>
              );
            })}
            {optimistic.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-muted">No tasks match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="relative -mx-1 overflow-x-auto pb-2">
      <div className="grid min-w-[1040px] grid-cols-5 gap-3 px-1">
        {COLS.map((col) => {
          const items = optimistic.filter((t) => t.status === col);
          return (
            <section
              key={col}
              aria-label={TASK_STATUS[col]}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(col);
              }}
              onDragLeave={() => setDragOver((c) => (c === col ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const id = e.dataTransfer.getData("text/plain");
                const t = optimistic.find((x) => x.id === id);
                if (t && t.status !== col) move(id, col);
              }}
              className={cn("flex min-h-[220px] flex-col rounded-[var(--radius-panel)] bg-sunken/60 p-2 transition-colors", dragOver === col && "bg-signal-soft ring-2 ring-signal/40")}
            >
              <header className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <h2 className="text-[13px] font-semibold">{TASK_STATUS[col]}</h2>
                <span className="text-[12px] tabular-nums text-muted">{items.length}</span>
              </header>
              <div className="flex flex-col gap-2">
                {items.map((t) => (
                  <article
                    key={t.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                    className="group cursor-grab rounded-[9px] border border-line bg-surface p-2.5 shadow-[0_1px_0_var(--line)] active:cursor-grabbing"
                  >
                    {showHackathon && <p className="mb-0.5 truncate text-[11.5px] text-muted">{t.hackathonName}</p>}
                    <Link href={openHref(t)} className={cn("block text-[13.5px] leading-snug font-medium hover:underline", t.status === "done" && "text-muted line-through")}>
                      {t.title}
                    </Link>
                    <Meta t={t} />
                    {/* keyboard / touch alternative to drag-and-drop */}
                    <select
                      aria-label={`Move ${t.title}`}
                      value={t.status}
                      onChange={(e) => move(t.id, e.target.value as BoardTask["status"])}
                      className="mt-2 w-full rounded-md border border-line bg-surface px-1.5 py-1 text-[12px] text-muted opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    >
                      {COLS.map((c) => (
                        <option key={c} value={c}>Move to: {TASK_STATUS[c]}</option>
                      ))}
                    </select>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function NewTaskForm({ hackathonId, members, defaultAssignee }: { hackathonId: string; members: { id: string; name: string }[]; defaultAssignee?: string }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" /> New task
      </Button>
    );
  return (
    <div className="w-full rounded-[var(--radius-panel)] border border-line bg-surface p-4">
      <ActionForm action={createTask} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="hackathonId" value={hackathonId} />
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-4">
          <label htmlFor="t-title" className="text-[13px] font-medium text-ink-2">Title</label>
          <Input id="t-title" name="title" required autoFocus placeholder="e.g. Build auth flow" />
          <FieldError name="title" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-assignee" className="text-[13px] font-medium text-ink-2">Assignee</label>
          <Select id="t-assignee" name="assigneeId" defaultValue={defaultAssignee ?? ""}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-prio" className="text-[13px] font-medium text-ink-2">Priority</label>
          <Select id="t-prio" name="priority" defaultValue="medium">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-status" className="text-[13px] font-medium text-ink-2">Status</label>
          <Select id="t-status" name="status" defaultValue="todo">
            {COLS.map((c) => (
              <option key={c} value={c}>{TASK_STATUS[c]}</option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="t-due" className="text-[13px] font-medium text-ink-2">Due</label>
          <Input id="t-due" name="dueAt" type="datetime-local" />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-4">
          <label htmlFor="t-desc" className="text-[13px] font-medium text-ink-2">Description</label>
          <Textarea id="t-desc" name="description" className="min-h-[60px]" />
        </div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <SubmitButton pendingText="Adding…">Add task</SubmitButton>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Close</Button>
        </div>
      </ActionForm>
    </div>
  );
}
