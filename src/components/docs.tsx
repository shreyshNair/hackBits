"use client";

import { useState } from "react";
import { Plus, Trash2, ExternalLink } from "lucide-react";
import { createDoc, deleteDoc } from "@/actions/project";
import { ActionForm, FieldError, SubmitButton } from "./client";
import { Panel, PanelHeader, Input, Select, Textarea, Button, Chip } from "./ui";
import { DOC_KIND } from "@/lib/domain";

type Doc = { id: string; kind: keyof typeof DOC_KIND; title: string; body: string; url: string; author: string; updated: string };

export function DocsPanel({ hackathonId, docs }: { hackathonId: string; docs: Doc[] }) {
  const [editing, setEditing] = useState<Doc | "new" | null>(null);
  const [filter, setFilter] = useState<string>("");
  const [open, setOpen] = useState<string | null>(null);
  const shown = docs.filter((d) => !filter || d.kind === filter);
  return (
    <Panel>
      <PanelHeader
        title="Shared docs"
        sub="Ideas, research, API references, meeting notes, decisions"
        action={
          <Button size="sm" variant="secondary" onClick={() => setEditing("new")}>
            <Plus className="size-3.5" /> Add
          </Button>
        }
      />
      {editing && (
        <ActionForm action={createDoc} resetOnSuccess onSuccess={() => setEditing(null)} className="flex flex-col gap-3 border-b border-line p-4" key={editing === "new" ? "new" : editing.id}>
          <input type="hidden" name="hackathonId" value={hackathonId} />
          {editing !== "new" && <input type="hidden" name="docId" value={editing.id} />}
          <div className="grid grid-cols-[130px_1fr] gap-2">
            <Select name="kind" defaultValue={editing === "new" ? "idea" : editing.kind} aria-label="Type">
              {Object.entries(DOC_KIND).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </Select>
            <Input name="title" placeholder="Title" defaultValue={editing === "new" ? "" : editing.title} required aria-label="Title" />
          </div>
          <FieldError name="title" />
          <Input name="url" type="url" placeholder="Link (optional)" defaultValue={editing === "new" ? "" : editing.url} aria-label="Link" />
          <FieldError name="url" />
          <Textarea name="body" placeholder="Write it down so nobody has to scroll the group chat…" defaultValue={editing === "new" ? "" : editing.body} className="min-h-[120px]" aria-label="Content" />
          <div className="flex gap-2">
            <SubmitButton size="sm" pendingText="Saving…">Save</SubmitButton>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </ActionForm>
      )}
      <div className="flex flex-wrap gap-1 border-b border-line px-4 py-2">
        <button onClick={() => setFilter("")} aria-pressed={!filter} className={`rounded-full px-2 py-0.5 text-[12px] ${!filter ? "bg-ink text-paper" : "text-muted hover:bg-sunken"}`}>All</button>
        {Object.entries(DOC_KIND).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} aria-pressed={filter === v} className={`rounded-full px-2 py-0.5 text-[12px] ${filter === v ? "bg-ink text-paper" : "text-muted hover:bg-sunken"}`}>{l}</button>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {shown.map((d) => (
          <li key={d.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <button className="min-w-0 text-left" onClick={() => setOpen(open === d.id ? null : d.id)} aria-expanded={open === d.id}>
                <span className="flex items-center gap-2">
                  <Chip>{DOC_KIND[d.kind]}</Chip>
                  <span className="truncate text-sm font-medium">{d.title}</span>
                </span>
                <span className="mt-0.5 block text-[12px] text-muted">{d.author} · {d.updated}</span>
              </button>
              <div className="flex shrink-0 items-center gap-1">
                {d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="grid size-7 place-items-center rounded-md text-muted hover:bg-sunken" aria-label="Open link"><ExternalLink className="size-3.5" /></a>}
                <button onClick={() => setEditing(d)} className="rounded-md px-1.5 py-1 text-[12px] text-muted hover:bg-sunken">Edit</button>
                <form action={deleteDoc} onSubmit={(e) => !confirm("Delete this doc?") && e.preventDefault()}>
                  <input type="hidden" name="hackathonId" value={hackathonId} />
                  <input type="hidden" name="docId" value={d.id} />
                  <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-bad-soft hover:text-bad" aria-label="Delete"><Trash2 className="size-3.5" /></button>
                </form>
              </div>
            </div>
            {open === d.id && d.body && <p className="mt-2 text-sm whitespace-pre-line text-ink-2">{d.body}</p>}
          </li>
        ))}
        {shown.length === 0 && <li className="px-4 py-5 text-sm text-muted">Nothing here yet. Capture ideas and decisions as you make them.</li>}
      </ul>
    </Panel>
  );
}
