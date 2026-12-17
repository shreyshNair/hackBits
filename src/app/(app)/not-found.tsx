import { Compass, LayoutDashboard, Trophy } from "lucide-react";
import { ButtonLink, PageHeader, Panel } from "@/components/ui";

export const metadata = { title: "Page not available" };

/**
 * The 404 users meet most often: `notFound()` from a page in this segment
 * (e.g. another team's hackathon) renders here, inside the workspace shell.
 */
export default function WorkspaceNotFound() {
  return (
    <>
      <PageHeader
        title="This page isn&apos;t available to this account"
        sub="The link may point to another team&apos;s workspace, or to something that has been deleted."
      />
      <Panel className="max-w-[680px]">
        <div className="flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-ink-2" aria-hidden>
              <Compass className="size-5" />
            </span>
            <div className="space-y-2 text-ink-2">
              <p>
                Team data is private. A hackathon, project or page that belongs to another team looks exactly like one
                that no longer exists — so you won&apos;t see anything here either way.
              </p>
              <p className="text-muted">
                Nothing is wrong with your account. If a teammate shared this link, ask them to resend the current
                address or invite you to the team.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/dashboard">
              <LayoutDashboard className="size-4" aria-hidden /> Go to Dashboard
            </ButtonLink>
            <ButtonLink href="/hackathons" variant="secondary">
              <Trophy className="size-4" aria-hidden /> My Hackathons
            </ButtonLink>
          </div>
        </div>
      </Panel>
    </>
  );
}