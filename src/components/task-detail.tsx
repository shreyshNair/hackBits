"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { updateTask, deleteTask, addComment } from "@/actions/project";
import { ActionForm, FieldError, SubmitButton, ConfirmButton } from "./client";
import { Avatar, Input, Select, Textarea } from "./ui";
import { TASK_STATUS } from "@/lib/domain";

export function TaskDetail({
  task,
  members,
  comments,
  closeHref,
  canDelete,
}: {
  task: { id: string; title: string; description: string; assigneeId: string; priority: string; status: string; dueAt: string; createdBy: string; createdAt: string };
  members: { id: string; name: string }[];
  comments: { id: string; body: string; userId: string | null; userName: string; at: string }[];
  closeHref: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    router.push(closeHref, { scroll: false });
  }, [router, closeHref]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const inside = panel.contains(active);
      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (previous && previous !== document.body && document.contains(previous)) previous.focus();
    };
  }, [close]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={task.title}>
      {/* Decorative, non-focusable click target; Escape and the close button provide the keyboard path. */}
      <div aria-hidden="true" tabIndex={-1} onClick={close} className="absolute inset-0 bg-ink/25" />
      <div ref={panelRef} tabIndex={-1} className="relative flex h-full w-full max-w-[520px] flex-col overflow-y-auto border-l border-line bg-surface shadow-2xl focus:outline-none">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3">
          <p className="text-[13px] text-muted">Task · created {task.createdAt}</p>
          <button ref={closeRef} type="button" onClick={close} className="grid size-8 place-items-center rounded-md hover:bg-sunken" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="p-5">
          <ActionForm action={updateTask} className="flex flex-col gap-3">
            <input type="hidden" name="taskId" value={task.id} />
            <Input name="title" defaultValue={task.title} className="h-10 text-[16px] font-semibold" aria-label="Title" required />
            <FieldError name="title" />
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-ink-2" htmlFor="td-status">Status</label>
                <Select id="td-status" name="status" defaultValue={task.status}>
                  {Object.entries(TASK_STATUS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-ink-2" htmlFor="td-assignee">Assignee</label>
                <Select id="td-assignee" name="assigneeId" defaultValue={task.assigneeId}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-ink-2" htmlFor="td-prio">Priority</label>
                <Select id="td-prio" name="priority" defaultValue={task.priority}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-ink-2" htmlFor="td-due">Due</label>
                <Input id="td-due" name="dueAt" type="datetime-local" defaultValue={task.dueAt} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium text-ink-2" htmlFor="td-desc">Description</label>
              <Textarea id="td-desc" name="description" defaultValue={task.description} className="min-h-[110px]" />
            </div>
            <SubmitButton pendingText="Saving…" className="self-start">Save task</SubmitButton>
          </ActionForm>

          <h2 className="t-section mt-8 mb-3">Comments</h2>
          <ul className="flex flex-col gap-3">
            {comments.map((c) => (
              <li key={c.id} className="flex gap-2.5">
                {c.userId && <Avatar id={c.userId} name={c.userName} size={24} />}
                <div className="min-w-0 flex-1 rounded-[9px] bg-sunken px-3 py-2">
                  <p className="text-[12px] text-muted"><b className="font-semibold text-ink">{c.userName}</b> · {c.at}</p>
                  <p className="mt-0.5 text-sm whitespace-pre-line">{c.body}</p>
                </div>
              </li>
            ))}
            {comments.length === 0 && <li className="text-sm text-muted">No comments yet.</li>}
          </ul>
          <ActionForm action={addComment} resetOnSuccess className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="taskId" value={task.id} />
            <Textarea name="body" placeholder="Write a comment… (the assignee is notified)" className="min-h-[64px]" aria-label="Comment" />
            <FieldError name="body" />
            <SubmitButton variant="secondary" size="sm" className="self-start" pendingText="Posting…">Comment</SubmitButton>
          </ActionForm>

          {canDelete && (
            <form action={deleteTask} className="mt-10 border-t border-line pt-4">
              <input type="hidden" name="taskId" value={task.id} />
              <ConfirmButton variant="danger" size="sm" message="Delete this task?">Delete task</ConfirmButton>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
