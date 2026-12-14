import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ButtonLink } from "@/components/ui";

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  const questions = [
    ["Which hackathons are we in?", "Every link anyone shares lands in one list, checked for duplicates."],
    ["Who hasn't registered?", "Each teammate marks their own status. The team only counts as registered when everyone is."],
    ["What's due next?", "Deadlines, milestones and meetings on one shared calendar, in each person's timezone."],
    ["Who gets reminded?", "Only the people who still need to act, by email, on a schedule, until they do."],
  ];
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1080px] flex-col px-6">
      <header className="flex h-16 items-center justify-between">
        <span className="text-[21px] font-extrabold" style={{ fontFamily: "var(--font-display)" }}>
          hack<span className="text-signal">Bits</span>
        </span>
        <nav className="flex items-center gap-2">
          <ButtonLink href="/login" variant="ghost">
            Log in
          </ButtonLink>
          <ButtonLink href="/signup">Create account</ButtonLink>
        </nav>
      </header>
      <main className="flex flex-1 flex-col justify-center gap-14 py-16">
        <div className="max-w-[760px]">
          <h1 className="t-display !text-[clamp(2.4rem,6vw,4.2rem)] !leading-[1.02]">
            Stop finding out the night before that a teammate never registered.
          </h1>
          <p className="mt-5 max-w-[58ch] text-[17px] text-ink-2">
            hackBits replaces the WhatsApp scroll and the shared spreadsheet with one workspace for your hackathon team:
            registrations, invite codes, deadlines, the project you&apos;re building, and what still has to be submitted.
          </p>
          <div className="mt-8 flex gap-3">
            <ButtonLink href="/signup" size="lg">
              Start a team workspace
            </ButtonLink>
            <ButtonLink href="/login" size="lg" variant="secondary">
              I have an invite code
            </ButtonLink>
          </div>
        </div>
        <dl className="grid gap-x-10 gap-y-7 border-t border-line pt-10 sm:grid-cols-2">
          {questions.map(([q, a]) => (
            <div key={q}>
              <dt className="t-title">{q}</dt>
              <dd className="mt-1.5 max-w-[48ch] text-ink-2">{a}</dd>
            </div>
          ))}
        </dl>
      </main>
      <footer className="py-6 text-[13px] text-muted">
        hackBits — built for teams of three, ready for more. <Link href="/signup" className="underline">Get started</Link>
      </footer>
    </div>
  );
}
