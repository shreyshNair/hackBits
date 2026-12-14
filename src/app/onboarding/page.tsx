import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listMyTeams } from "@/lib/team";
import { createTeam, joinTeam } from "@/actions/team";
import { ActionForm, FieldError, SubmitButton } from "@/components/client";
import { Input, Panel } from "@/components/ui";

export const metadata = { title: "Set up your team" };

export default async function Onboarding() {
  const user = await requireUser();
  const teams = await listMyTeams(user.id);
  return (
    <main className="mx-auto max-w-[880px] px-6 py-14">
      <p className="text-[19px] font-extrabold" style={{ fontFamily: "var(--font-display)" }}>
        hack<span className="text-signal">Bits</span>
      </p>
      <h1 className="t-display mt-8">Hi {user.name.split(" ")[0]} — start a team or join one</h1>
      <p className="mt-2 max-w-[60ch] text-ink-2">
        A team is a private workspace. Hackathons, invite codes and progress are only visible to its members.
      </p>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <Panel className="p-5">
          <h2 className="t-title">Create a team</h2>
          <p className="mt-1 mb-4 text-sm text-muted">You&apos;ll get an invite link to share with teammates.</p>
          <ActionForm action={createTeam} className="flex flex-col gap-3">
            <label htmlFor="name" className="text-[13px] font-medium text-ink-2">
              Team name
            </label>
            <Input id="name" name="name" placeholder="e.g. Null Pointers" required minLength={2} />
            <FieldError name="name" />
            <SubmitButton pendingText="Creating…">Create team</SubmitButton>
          </ActionForm>
        </Panel>
        <Panel className="p-5">
          <h2 className="t-title">Join a team</h2>
          <p className="mt-1 mb-4 text-sm text-muted">Paste the invite code or the full invite link.</p>
          <ActionForm action={joinTeam} className="flex flex-col gap-3">
            <label htmlFor="code" className="text-[13px] font-medium text-ink-2">
              Invite code
            </label>
            <Input id="code" name="code" placeholder="e.g. 7QK2M9XWPA" required autoComplete="off" />
            <FieldError name="code" />
            <SubmitButton variant="secondary" pendingText="Joining…">
              Join team
            </SubmitButton>
          </ActionForm>
        </Panel>
      </div>
      {teams.length > 0 && (
        <p className="mt-8 text-sm text-ink-2">
          Already in {teams.map((t) => t.name).join(", ")}.{" "}
          <Link href="/dashboard" className="font-semibold text-signal hover:underline">
            Go to your dashboard
          </Link>
        </p>
      )}
    </main>
  );
}
