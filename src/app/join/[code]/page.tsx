import { redirect } from "next/navigation";
import { eq, count } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { joinTeam } from "@/actions/team";
import { ActionForm, FieldError, SubmitButton } from "@/components/client";
import { ButtonLink, Panel } from "@/components/ui";

export const metadata = { title: "Join team" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(`/join/${code}`)}`);
  const db = await getDb();
  const [team] = await db.select().from(schema.teams).where(eq(schema.teams.inviteCode, code.toUpperCase())).limit(1);
  const valid = team && team.inviteEnabled;
  const [{ n }] = valid ? await db.select({ n: count() }).from(schema.teamMembers).where(eq(schema.teamMembers.teamId, team.id)) : [{ n: 0 }];
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <Panel className="w-full max-w-[420px] p-6">
        {valid ? (
          <>
            <p className="text-sm text-muted">You&apos;ve been invited to join</p>
            <h1 className="t-display mt-1">{team.name}</h1>
            <p className="mt-2 text-sm text-ink-2">
              {n} member{n === 1 ? "" : "s"} so far. Joining gives you access to the team&apos;s hackathons, codes and calendar.
            </p>
            <ActionForm action={joinTeam} className="mt-6">
              <input type="hidden" name="code" value={code} />
              <SubmitButton size="lg" className="w-full" pendingText="Joining…">
                Join {team.name}
              </SubmitButton>
              <FieldError name="code" />
            </ActionForm>
          </>
        ) : (
          <>
            <h1 className="t-title">This invite link isn&apos;t valid</h1>
            <p className="mt-2 text-sm text-ink-2">It may have been reset by the team owner. Ask them for a fresh link.</p>
            <ButtonLink href="/onboarding" variant="secondary" className="mt-5">
              Enter a code instead
            </ButtonLink>
          </>
        )}
      </Panel>
    </main>
  );
}
