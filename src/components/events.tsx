"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { createEvent, deleteEvent } from "@/actions/hackathons";
import { ActionForm, ConfirmButton, FieldError, SubmitButton } from "./client";
import { Input, Select } from "./ui";

export function EventForm({ hackathons }: { hackathons: { id: string; name: string }[] }) {
  return (
    <ActionForm action={createEvent} resetOnSuccess className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ev-title" className="text-[13px] font-medium text-ink-2">Title</label>
        <Input id="ev-title" name="title" required placeholder="e.g. Idea sync" />
        <FieldError name="title" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ev-type" className="text-[13px] font-medium text-ink-2">Type</label>
          <Select id="ev-type" name="type" defaultValue="meeting">
            <option value="meeting">Meeting</option>
            <option value="milestone">Milestone</option>
            <option value="custom">Other</option>
          </Select>
          <p className="text-[11.5px] text-muted">“Other” is shown as a milestone on the calendar.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ev-h" className="text-[13px] font-medium text-ink-2">Hackathon</label>
          <Select id="ev-h" name="hackathonId" defaultValue="">
            <option value="">None</option>
            {hackathons.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </Select>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ev-at" className="text-[13px] font-medium text-ink-2">When</label>
        <Input id="ev-at" name="startsAt" type="datetime-local" required />
        <FieldError name="startsAt" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ev-ends" className="text-[13px] font-medium text-ink-2">Ends (optional)</label>
        <Input id="ev-ends" name="endsAt" type="datetime-local" />
        <FieldError name="endsAt" />
      </div>
      <SubmitButton variant="secondary" pendingText="Adding…">Add to calendar</SubmitButton>
    </ActionForm>
  );
}

const DELETE_LABEL = { meeting: "meeting", milestone: "milestone", custom: "event" } as const;

export function EventDelete({ id, title, type }: { id: string; title: string; type: keyof typeof DELETE_LABEL }) {
  return (
    <form action={deleteEvent}>
      <input type="hidden" name="id" value={id} />
      <ConfirmButton
        message={`Remove “${title}”? This can’t be undone.`}
        variant="ghost"
        size="sm"
        className="size-7 px-0 text-muted hover:bg-bad-soft hover:text-bad"
        aria-label={`Remove ${DELETE_LABEL[type]} “${title}”`}
      >
        <Trash2 className="size-3.5" />
      </ConfirmButton>
    </form>
  );
}

/** Scrolls its content into view whenever `watch` changes — used to reveal the selected-day panel. */
export function ScrollIntoViewOnChange({ watch, children }: { watch: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [watch]);
  return <div ref={ref} className="scroll-mt-24">{children}</div>;
}
