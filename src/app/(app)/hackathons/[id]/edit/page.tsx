import { requireHackathonAccess, canEditHackathon, canManage } from "@/lib/team";
import { updateHackathon, deleteHackathon } from "@/actions/hackathons";
import { toLocalInput } from "@/lib/domain";
import { HackathonForm } from "@/components/hackathon-form";
import { ConfirmButton } from "@/components/client";
import { Panel, Empty } from "@/components/ui";

export const metadata = { title: "Edit hackathon" };

export default async function EditHackathon({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireHackathonAccess(id);
  const h = ctx.hackathon;
  const tz = ctx.user.timezone;
  if (!canEditHackathon(ctx, h.createdBy))
    return (
      <Panel>
        <Empty title="Only the person who added this hackathon or a team admin can edit it">Ask your team owner to allow member edits in Team settings.</Empty>
      </Panel>
    );
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  const initial: Record<string, string> = {
    id: h.id,
    name: h.name,
    organizer: s(h.organizer),
    websiteUrl: s(h.websiteUrl),
    registrationUrl: s(h.registrationUrl),
    description: s(h.description),
    category: s(h.category),
    mode: h.mode,
    location: s(h.location),
    prizePool: s(h.prizePool),
    eligibility: s(h.eligibility),
    teamSizeMin: s(h.teamSizeMin),
    teamSizeMax: s(h.teamSizeMax),
    status: h.status,
    teamName: s(h.teamName),
    teamInviteCode: s(h.teamInviteCode),
    teamRegistrationUrl: s(h.teamRegistrationUrl),
    instructions: s(h.instructions),
    result: s(h.result),
    resultNotes: s(h.resultNotes),
    registrationOpensAt: toLocalInput(h.registrationOpensAt, tz),
    registrationDeadline: toLocalInput(h.registrationDeadline, tz),
    ideaDeadline: toLocalInput(h.ideaDeadline, tz),
    devStartAt: toLocalInput(h.devStartAt, tz),
    startAt: toLocalInput(h.startAt, tz),
    endAt: toLocalInput(h.endAt, tz),
    submissionDeadline: toLocalInput(h.submissionDeadline, tz),
    resultsAt: toLocalInput(h.resultsAt, tz),
  };
  return (
    <>
      <HackathonForm action={updateHackathon} mode="edit" timezone={tz} initial={initial} />
      {(canManage(ctx.role) || h.createdBy === ctx.user.id) && (
        <Panel className="mt-8 flex flex-wrap items-center justify-between gap-3 border-bad/30 p-5">
          <div>
            <p className="t-section">Delete this hackathon</p>
            <p className="text-sm text-muted">Removes its registrations, project, tasks and submission for the whole team. This can&apos;t be undone.</p>
          </div>
          <form action={deleteHackathon}>
            <input type="hidden" name="id" value={h.id} />
            <ConfirmButton variant="danger" message={`Delete ${h.name} and all its data for everyone?`}>
              Delete hackathon
            </ConfirmButton>
          </form>
        </Panel>
      )}
    </>
  );
}
