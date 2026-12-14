"use client";

import { Trash2 } from "lucide-react";
import { createEvent, deleteEvent } from "@/actions/hackathons";
import { ActionForm, FieldError, SubmitButton } from "./client";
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
      <SubmitButton variant="secondary" pendingText="Adding…">Add to calendar</SubmitButton>
    </ActionForm>
  );
}

export function EventDelete({ id }: { id: string }) {
  return (
    <form action={deleteEvent}>
      <input type="hidden" name="id" value={id} />
      <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-bad-soft hover:text-bad" aria-label="Remove meeting">
        <Trash2 className="size-3.5" />
      </button>
    </form>
  );
}
