import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { FileText } from "lucide-react";
import { getDb, schema } from "@/db";
import { requireActiveTeam, canManage } from "@/lib/team";
import { loadWorkspace } from "@/lib/queries";
import { RESOURCE_KIND } from "@/lib/domain";
import { Panel, PanelHeader, PageHeader, Empty } from "@/components/ui";
import { SecretValue, CopyButton } from "@/components/client";
import { ResourceForm, ResourceDelete } from "@/components/resources";

export const metadata = { title: "Codes & links" };

export default async function ResourcesPage() {
  const ctx = await requireActiveTeam();
  const db = await getDb();
  const { hackathons } = await loadWorkspace(ctx.team.id);
  const rows = await db.select().from(schema.resources).where(eq(schema.resources.teamId, ctx.team.id)).orderBy(desc(schema.resources.createdAt));
  const hName = new Map(hackathons.map((h) => [h.id, h.name]));
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = r.hackathonId ?? "team";
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const withCodes = hackathons.filter((h) => h.teamInviteCode && !rows.some((r) => r.hackathonId === h.id && r.value === h.teamInviteCode));

  return (
    <>
      <PageHeader title="Codes & links" sub="Invitation codes, team codes, Discord and WhatsApp links, organizer contacts and files — only visible to your team." />
      <Panel className="mb-6 p-4">
        <ResourceForm hackathons={hackathons.map((h) => ({ id: h.id, name: h.name }))} />
      </Panel>
      {rows.length === 0 && withCodes.length === 0 ? (
        <Panel>
          <Empty title="Nothing saved yet">Stop searching the group chat for that team code. Save it once here and copy it with one click.</Empty>
        </Panel>
      ) : (
        <div className="flex flex-col gap-6">
          {[...groups.entries(), ...withCodes.filter((h) => !groups.has(h.id)).map((h) => [h.id, []] as [string, typeof rows])].map(([k, list]) => {
            const h = hackathons.find((x) => x.id === k);
            return (
              <Panel key={k}>
                <PanelHeader title={k === "team" ? "Whole team" : <Link href={`/hackathons/${k}`} className="hover:underline">{hName.get(k)}</Link>} />
                <ul className="divide-y divide-line">
                  {h?.teamInviteCode && !list.some((r) => r.value === h.teamInviteCode) && (
                    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="font-medium">Team invitation code</p>
                        <p className="text-[12.5px] text-muted">From hackathon details</p>
                      </div>
                      <SecretValue value={h.teamInviteCode} />
                    </li>
                  )}
                  {list.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium">{r.label}</p>
                        <p className="text-[12.5px] text-muted">{RESOURCE_KIND[r.kind]}{r.notes ? ` · ${r.notes}` : ""}</p>
                      </div>
                      <span className="flex flex-wrap items-center gap-2">
                        {r.value && (r.kind === "invite_code" || r.kind === "team_code" ? <SecretValue value={r.value} /> : <><span className="max-w-[260px] truncate text-sm">{r.value}</span><CopyButton value={r.value} /></>)}
                        {r.url && (
                          <>
                            <a className="max-w-[240px] truncate text-sm text-signal hover:underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.url.replace(/^https?:\/\//, "")}</a>
                            <CopyButton value={r.url} label="Copy link" />
                          </>
                        )}
                        {r.attachmentId && <a href={`/api/files/${r.attachmentId}`} target="_blank" className="inline-flex items-center gap-1 text-sm text-signal hover:underline"><FileText className="size-3.5" />File</a>}
                        {(r.createdBy === ctx.user.id || canManage(ctx.role)) && <ResourceDelete id={r.id} />}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
