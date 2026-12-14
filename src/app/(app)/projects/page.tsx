import Link from "next/link";
import { requireActiveTeam } from "@/lib/team";
import { loadWorkspace, isLive } from "@/lib/queries";
import { fmt, countdown } from "@/lib/utils";
import { Panel, PageHeader, Progress, Chip, Empty, ButtonLink } from "@/components/ui";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const ctx = await requireActiveTeam();
  const tz = ctx.user.timezone;
  const { hackathons } = await loadWorkspace(ctx.team.id);
  const now = new Date();
  const list = hackathons.filter((h) => isLive(h.status) || h.status === "submitted" || h.projectStarted);
  return (
    <>
      <PageHeader title="Projects" sub="What you're building for each hackathon, and how far along it is." />
      {list.length === 0 ? (
        <Panel>
          <Empty title="No projects yet" action={<ButtonLink href="/hackathons">Open a hackathon</ButtonLink>}>
            Each hackathon gets a project workspace with tasks, docs and a submission checklist.
          </Empty>
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((h) => {
            const pct = h.tasks.length ? Math.round((h.taskDone / h.tasks.length) * 100) : 0;
            const overdue = h.tasks.filter((t) => t.dueAt && t.dueAt < now && t.status !== "done").length;
            return (
              <Panel key={h.id} className="flex flex-col p-4">
                <p className="truncate text-[12.5px] text-muted">{h.name}</p>
                <Link href={`/hackathons/${h.id}/project`} className="t-title mt-0.5 truncate hover:underline">
                  {h.project?.name || "Untitled project"}
                </Link>
                {h.project?.problemStatement && <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{h.project.problemStatement}</p>}
                {h.project?.techStack && <p className="mt-2 truncate text-[12.5px] text-muted">{h.project.techStack}</p>}
                <div className="mt-auto pt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[12.5px] text-muted">
                    <span>{h.taskDone}/{h.tasks.length} tasks{overdue ? <span className="text-bad"> · {overdue} overdue</span> : null}</span>
                    <span className="tabular-nums">{pct}%</span>
                  </div>
                  <Progress value={pct} />
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
                    {h.submitted ? <Chip t="ok">Submitted</Chip> : h.submissionDeadline ? <Chip t={h.submissionDeadline < now ? "bad" : "neutral"}>Submit {h.submissionDeadline > now ? `in ${countdown(h.submissionDeadline, now)}` : `by ${fmt(h.submissionDeadline, tz, "d MMM")}`}</Chip> : null}
                    <Link href={`/hackathons/${h.id}/tasks`} className="ml-auto font-medium text-signal hover:underline">Task board</Link>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
