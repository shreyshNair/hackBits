import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireHackathonAccess } from "@/lib/team";
import { HACK_STATUS } from "@/lib/domain";
import { Chip } from "@/components/ui";
import { Tabs } from "@/components/tabs";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { hackathon } = await requireHackathonAccess(id);
  return { title: hackathon.name };
}

export default async function HackathonLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { hackathon: h } = await requireHackathonAccess(id);
  const base = `/hackathons/${id}`;
  return (
    <>
      <nav className="mb-2 text-[13px] text-muted">
        <Link href="/hackathons" className="hover:text-ink">My Hackathons</Link> / <span className="text-ink-2">{h.name}</span>
      </nav>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="t-display">{h.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
            <Chip t={h.status === "submitted" || h.status === "completed" ? "ok" : h.status === "building" ? "signal" : "neutral"}>{HACK_STATUS[h.status]}</Chip>
            {h.organizer && <span>by {h.organizer}</span>}
            {h.category && <span className="text-muted">· {h.category}</span>}
            <span className="text-muted">· {h.mode === "offline" ? h.location || "In person" : h.mode === "hybrid" ? `Hybrid${h.location ? `, ${h.location}` : ""}` : "Online"}</span>
            {h.prizePool && <span className="text-muted">· {h.prizePool} prizes</span>}
            {h.result && <Chip t="signal">{h.result}</Chip>}
          </div>
        </div>
        <div className="flex gap-2">
          {(h.registrationUrl || h.websiteUrl) && (
            <a
              href={h.registrationUrl ?? h.websiteUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-sunken"
            >
              Open site <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      </div>
      <Tabs
        items={[
          { href: base, label: "Overview" },
          { href: `${base}/project`, label: "Project" },
          { href: `${base}/tasks`, label: "Tasks" },
          { href: `${base}/submission`, label: "Submission" },
          { href: `${base}/edit`, label: "Edit details" },
        ]}
      />
      <div className="mt-6">{children}</div>
    </>
  );
}
