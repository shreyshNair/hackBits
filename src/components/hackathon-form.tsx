"use client";

import { useActionState, useState, useTransition, useEffect, useRef } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Link2, Sparkles, Loader2, AlertTriangle } from "lucide-react";
import { Button, Input, Select, Textarea, Panel } from "./ui";
import { SubmitButton } from "./client";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validation";
import type { Extracted } from "@/lib/smart";
import type { SmartResult } from "@/actions/smart";

export type HackathonFormValues = Record<string, string>;

const LABELS: Record<string, string> = {
  name: "Name",
  organizer: "Organizer",
  websiteUrl: "Website",
  registrationUrl: "Registration link",
  description: "Description",
  category: "Category",
  mode: "Format",
  location: "Location",
  prizePool: "Prize pool",
  eligibility: "Eligibility",
  teamSizeMin: "Min team size",
  teamSizeMax: "Max team size",
  registrationOpensAt: "Registration opens",
  registrationDeadline: "Registration deadline",
  ideaDeadline: "Idea submission deadline",
  devStartAt: "Development starts",
  startAt: "Hackathon starts",
  endAt: "Hackathon ends",
  submissionDeadline: "Final submission deadline",
  resultsAt: "Results announced",
  teamName: "Team name",
  teamInviteCode: "Team invitation code",
  teamRegistrationUrl: "Team registration link",
  instructions: "Additional instructions",
};

export function HackathonForm({
  action,
  initial,
  mode,
  timezone,
  quickAdd,
  extract,
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  initial: HackathonFormValues;
  mode: "create" | "edit";
  timezone: string;
  quickAdd?: (text: string) => Promise<SmartResult>;
  extract?: (url: string) => Promise<SmartResult>;
}) {
  const [state, formAction] = useActionState(action, null);
  const { register, setValue, reset } = useForm<HackathonFormValues>({ defaultValues: initial });
  const [filled, setFilled] = useState<Record<string, string>>({});
  const [dupe, setDupe] = useState<{ id: string; name: string } | null>(null);
  const [link, setLink] = useState("");
  const [sentence, setSentence] = useState("");
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"link" | "text" | null>(null);
  const allowDuplicateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.error && !state.fieldErrors) toast.error(state.error);
  }, [state]);

  // React resets an uncontrolled <form action> once the action resolves, so a
  // rejected submit would blank the whole form. The actions echo the submitted
  // values back; put them back so a typo never costs the user their input.
  useEffect(() => {
    const values = (state?.data as { values?: HackathonFormValues } | undefined)?.values;
    if (state && state.ok === false && values) reset(values);
  }, [state, reset]);
  const stateDupeId = (state?.data as { duplicateId?: string } | undefined)?.duplicateId;
  const shownDupe = dupe ?? (stateDupeId ? { id: stateDupeId, name: "this hackathon" } : null);

  const apply = (fields: Extracted, sources?: Record<string, string>, fallback = "your sentence") => {
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(fields)) {
      if (!v) continue;
      setValue(k, String(v), { shouldDirty: true });
      next[k] = sources?.[k] ?? fallback;
    }
    setFilled((f) => ({ ...f, ...next }));
    const n = Object.keys(next).length;
    toast.success(`Filled ${n} field${n === 1 ? "" : "s"} — check them before saving.`);
  };

  const run = (kind: "link" | "text") =>
    start(async () => {
      setBusy(kind);
      const res = kind === "link" ? await extract!(link) : await quickAdd!(sentence);
      setBusy(null);
      setDupe(res.duplicate ?? null);
      if (res.fields) apply(res.fields, res.sources, kind === "link" ? "the page" : "your sentence");
      if (!res.ok) toast.error(res.error);
    });

  const err = (k: string) => state?.fieldErrors?.[k];
  const F = ({ name, type = "text", placeholder, hint, className, as }: { name: string; type?: string; placeholder?: string; hint?: string; className?: string; as?: "textarea" }) => (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={name} className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
        {LABELS[name]}
        {filled[name] && <span className="rounded-full bg-signal-soft px-1.5 text-[11px] font-medium text-signal">from {filled[name]}</span>}
      </label>
      {as === "textarea" ? (
        <Textarea id={name} {...register(name)} placeholder={placeholder} aria-invalid={!!err(name)} className={cn(filled[name] && "border-signal/60")} />
      ) : (
        <Input id={name} type={type} {...register(name)} placeholder={placeholder} aria-invalid={!!err(name)} className={cn(filled[name] && "border-signal/60")} />
      )}
      {err(name) ? <p className="text-[12.5px] text-bad">{err(name)}</p> : hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      {mode === "create" && (
        <Panel className="grid gap-5 p-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <p className="t-section flex items-center gap-2">
              <Link2 className="size-4 text-signal" /> Start from a link
            </p>
            <p className="text-[13px] text-muted">We read the page&apos;s title, dates and details. Anything we can&apos;t find stays empty.</p>
            <div className="flex gap-2">
              <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" aria-label="Hackathon link" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), link && run("link"))} />
              <Button type="button" variant="secondary" onClick={() => run("link")} disabled={!link || pending}>
                {busy === "link" ? <Loader2 className="size-4 animate-spin" /> : null} Fetch details
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p className="t-section flex items-center gap-2">
              <Sparkles className="size-4 text-signal" /> Or describe it
            </p>
            <Textarea
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              className="min-h-[60px]"
              aria-label="Describe the hackathon"
              placeholder="Add Smart India Hackathon, registration closes on 20 December, team code ABC123."
            />
            <Button type="button" variant="secondary" className="self-start" onClick={() => run("text")} disabled={!sentence || pending}>
              {busy === "text" ? <Loader2 className="size-4 animate-spin" /> : null} Fill the form
            </Button>
          </div>
        </Panel>
      )}

      {shownDupe && (
        <div role="alert" className="flex items-start gap-3 rounded-[var(--radius-panel)] border border-warn/40 bg-warn-soft px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
          <p>
            Your team already tracks <b>{shownDupe.name}</b> with this link.{" "}
            <Link href={`/hackathons/${shownDupe.id}`} className="font-semibold text-signal underline">
              Open the existing entry
            </Link>{" "}
            instead of adding a duplicate.
          </p>
        </div>
      )}

      <form action={formAction} className="flex flex-col gap-6">
        {state?.error && state.fieldErrors && <p className="rounded-[var(--radius-control)] bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
        {initial.id && <input type="hidden" name="id" value={initial.id} />}

        {shownDupe && (
          <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-panel)] border border-warn/40 bg-warn-soft px-4 py-3">
            <input ref={allowDuplicateRef} type="hidden" name="allowDuplicate" defaultValue="" />
            <p className="text-sm text-ink-2">
              Tracking another round with the same link? You can still add it as a separate entry.
            </p>
            <Button
              type="submit"
              variant="secondary"
              onClick={() => {
                if (allowDuplicateRef.current) allowDuplicateRef.current.value = "true";
              }}
            >
              Add it anyway
            </Button>
          </div>
        )}

        <Panel className="p-5">
          <h2 className="t-title mb-4">Basics</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{F({ name: "name", placeholder: "e.g. Smart India Hackathon 2026" })}</div>
            {F({ name: "organizer" })}
            {F({ name: "category", placeholder: "AI, Web3, Health, Open…" })}
            {F({ name: "registrationUrl", type: "url", placeholder: "https://…", hint: "Used to catch duplicates in your workspace." })}
            {F({ name: "websiteUrl", type: "url", placeholder: "https://…" })}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="mode" className="text-[13px] font-medium text-ink-2">
                Format {filled.mode && <span className="ml-1 rounded-full bg-signal-soft px-1.5 text-[11px] text-signal">from {filled.mode}</span>}
              </label>
              <Select id="mode" {...register("mode")}>
                <option value="online">Online</option>
                <option value="offline">In person</option>
                <option value="hybrid">Hybrid</option>
              </Select>
            </div>
            {F({ name: "location", placeholder: "City or venue, if in person" })}
            {F({ name: "prizePool", placeholder: "e.g. ₹1,00,000 or $10k" })}
            <div className="grid grid-cols-2 gap-3">
              {F({ name: "teamSizeMin", type: "number" })}
              {F({ name: "teamSizeMax", type: "number" })}
            </div>
            <div className="sm:col-span-2">{F({ name: "description", as: "textarea" })}</div>
            <div className="sm:col-span-2">{F({ name: "eligibility", as: "textarea" })}</div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="status" className="text-[13px] font-medium text-ink-2">Status</label>
              <Select id="status" {...register("status")}>
                <option value="interested">Interested</option>
                <option value="applying">Applying</option>
                <option value="registered">Registered</option>
                <option value="building">Building</option>
                <option value="submitted">Submitted</option>
                <option value="completed">Completed</option>
                <option value="withdrawn">Withdrawn</option>
              </Select>
            </div>
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="t-title">Important dates</h2>
          <p className="mt-1 mb-4 text-[13px] text-muted">
            Enter times in your timezone ({timezone}). Teammates see them converted to theirs. Leave unknown dates empty — reminders only use dates you set.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {["registrationOpensAt", "registrationDeadline", "ideaDeadline", "devStartAt", "startAt", "endAt", "submissionDeadline", "resultsAt"].map((n) => (
              <div key={n}>{F({ name: n, type: "datetime-local" })}</div>
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="t-title">Team information</h2>
          <p className="mt-1 mb-4 text-[13px] text-muted">Only members of your team can see these. Codes are masked until someone reveals them.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {F({ name: "teamName" })}
            {F({ name: "teamInviteCode", placeholder: "Code teammates use to join your team on the hackathon site" })}
            {F({ name: "teamRegistrationUrl", type: "url", placeholder: "https://…" })}
            <div className="sm:col-span-2">{F({ name: "instructions", as: "textarea" })}</div>
          </div>
        </Panel>

        {mode === "edit" && (
          <Panel className="p-5">
            <h2 className="t-title mb-4">Results</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="result" className="text-[13px] font-medium text-ink-2">Outcome</label>
                <Input id="result" {...register("result")} placeholder="e.g. Winner, Top 10, Participated" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="resultNotes" className="text-[13px] font-medium text-ink-2">Notes</label>
                <Input id="resultNotes" {...register("resultNotes")} />
              </div>
            </div>
          </Panel>
        )}

        <div className="sticky bottom-0 -mx-1 flex items-center gap-3 border-t border-line bg-paper/95 px-1 py-3 backdrop-blur">
          <SubmitButton size="lg" pendingText="Saving…">{mode === "create" ? "Add hackathon" : "Save changes"}</SubmitButton>
          <Link href={initial.id ? `/hackathons/${initial.id}` : "/hackathons"} className="text-sm text-muted hover:text-ink">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
