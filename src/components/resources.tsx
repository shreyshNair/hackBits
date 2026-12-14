"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createResource, deleteResource } from "@/actions/hackathons";
import { ActionForm, FieldError, SubmitButton } from "./client";
import { Button, Input, Select } from "./ui";
import { RESOURCE_KIND } from "@/lib/domain";

export function ResourceForm({ hackathonId, hackathons }: { hackathonId?: string; hackathons?: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" /> Add code, link or file
      </Button>
    );
  return (
    <ActionForm action={createResource} resetOnSuccess onSuccess={() => setOpen(false)} className="grid gap-3 sm:grid-cols-2">
      {hackathonId && <input type="hidden" name="hackathonId" value={hackathonId} />}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="res-kind" className="text-[13px] font-medium text-ink-2">Type</label>
        <Select id="res-kind" name="kind" defaultValue="invite_code">
          {Object.entries(RESOURCE_KIND).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="res-label" className="text-[13px] font-medium text-ink-2">Label</label>
        <Input id="res-label" name="label" required placeholder="e.g. Discord server, Mentor contact" />
        <FieldError name="label" />
      </div>
      {hackathons && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="res-h" className="text-[13px] font-medium text-ink-2">Hackathon</label>
          <Select id="res-h" name="hackathonId" defaultValue="">
            <option value="">Whole team (not tied to one hackathon)</option>
            {hackathons.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </Select>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="res-value" className="text-[13px] font-medium text-ink-2">Code or text</label>
        <Input id="res-value" name="value" autoComplete="off" placeholder="e.g. ABC123, +91 98…, name@org.com" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="res-url" className="text-[13px] font-medium text-ink-2">Link</label>
        <Input id="res-url" name="url" type="url" placeholder="https://…" />
        <FieldError name="url" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="res-file" className="text-[13px] font-medium text-ink-2">File (optional, 5 MB max)</label>
        <Input id="res-file" name="file" type="file" className="pt-1.5 text-[13px]" accept="image/*,application/pdf,text/plain,text/markdown" />
        <FieldError name="file" />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <label htmlFor="res-notes" className="text-[13px] font-medium text-ink-2">Notes</label>
        <Input id="res-notes" name="notes" />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <SubmitButton size="sm" pendingText="Saving…">Save</SubmitButton>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </ActionForm>
  );
}

export function ResourceDelete({ id }: { id: string }) {
  return (
    <form action={deleteResource} onSubmit={(e) => !confirm("Delete this item for the whole team?") && e.preventDefault()}>
      <input type="hidden" name="id" value={id} />
      <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-bad-soft hover:text-bad" aria-label="Delete">
        <Trash2 className="size-3.5" />
      </button>
    </form>
  );
}
