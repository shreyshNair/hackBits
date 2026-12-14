"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { BellRing, Loader2 } from "lucide-react";
import { updateMyRegistration, nudgeMember } from "@/actions/hackathons";
import { ActionForm, FieldError, SubmitButton } from "./client";
import { Input, Select, Textarea, Button } from "./ui";
import { REG_STATUS } from "@/lib/domain";

export function RegistrationForm({
  hackathonId,
  current,
  registrationUrl,
}: {
  hackathonId: string;
  current: { status: string; registrationRef: string; notes: string; confirmedAt: string };
  registrationUrl: string | null;
}) {
  const [status, setStatus] = useState(current.status);
  return (
    <ActionForm action={updateMyRegistration} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="hackathonId" value={hackathonId} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="reg-status" className="text-[13px] font-medium text-ink-2">My status</label>
        <Select id="reg-status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {Object.entries(REG_STATUS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
        {registrationUrl && status !== "registered" && (
          <a href={registrationUrl} target="_blank" rel="noopener noreferrer" className="text-[12.5px] text-signal hover:underline">
            Open the registration page
          </a>
        )}
      </div>
      {status === "registered" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-confirmed" className="text-[13px] font-medium text-ink-2">Confirmed on</label>
          <Input id="reg-confirmed" name="confirmedAt" type="datetime-local" defaultValue={current.confirmedAt} />
          <p className="text-[12.5px] text-muted">Leave empty to use now.</p>
        </div>
      ) : (
        <div />
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="reg-ref" className="text-[13px] font-medium text-ink-2">Registration ID (optional)</label>
        <Input id="reg-ref" name="registrationRef" defaultValue={current.registrationRef} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="reg-proof" className="text-[13px] font-medium text-ink-2">Confirmation screenshot or PDF (optional)</label>
        <Input id="reg-proof" name="proof" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" className="pt-1.5 text-[13px]" />
        <FieldError name="proof" />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <label htmlFor="reg-notes" className="text-[13px] font-medium text-ink-2">Notes (optional)</label>
        <Textarea id="reg-notes" name="notes" defaultValue={current.notes} className="min-h-[56px]" placeholder={status === "issue" ? "What's blocking you? Your team will see this." : ""} />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton pendingText="Saving…">Save my registration</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function NudgeButton({ hackathonId, userId, name }: { hackathonId: string; userId: string; name: string }) {
  const [state, action, pending] = useActionState(nudgeMember, null);
  useEffect(() => {
    if (state?.ok) toast.success(state.message);
    else if (state?.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={action}>
      <input type="hidden" name="hackathonId" value={hackathonId} />
      <input type="hidden" name="userId" value={userId} />
      <Button variant="secondary" size="sm" disabled={pending || state?.ok}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <BellRing className="size-3.5" />}
        {state?.ok ? "Reminded" : `Remind ${name}`}
      </Button>
    </form>
  );
}
