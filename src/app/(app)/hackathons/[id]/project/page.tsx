import { asc, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { getDb, schema } from "@/db";
import { requireHackathonAccess } from "@/lib/team";
import { saveProject } from "@/actions/project";
import { fmt } from "@/lib/utils";
import { ActionForm, FieldError, SubmitButton } from "@/components/client";
import { Panel, PanelHeader, Input, Textarea } from "@/components/ui";
import { DocsPanel } from "@/components/docs";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireHackathonAccess(id);
  const db = await getDb();
  let [p] = await db.select().from(schema.projects).where(eq(schema.projects.hackathonId, id));
  if (!p) [p] = await db.insert(schema.projects).values({ hackathonId: id }).onConflictDoNothing().returning();
  p ??= (await db.select().from(schema.projects).where(eq(schema.projects.hackathonId, id)))[0];
  const docs = await db
    .select({ doc: schema.projectDocs, author: schema.users.name })
    .from(schema.projectDocs)
    .leftJoin(schema.users, eq(schema.users.id, schema.projectDocs.createdBy))
    .where(eq(schema.projectDocs.projectId, p.id))
    .orderBy(asc(schema.projectDocs.kind), asc(schema.projectDocs.createdAt));

  const links = [
    ["Repository", p.repoUrl],
    ["Deployment", p.deployUrl],
    ["Presentation", p.presentationUrl],
    ["Demo video", p.demoVideoUrl],
  ].filter(([, v]) => v) as [string, string][];

  const T = ({ name, label, rows }: { name: keyof typeof p; label: string; rows?: number }) => (
    // plain helper (called as a function, not rendered as a component)
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-[13px] font-medium text-ink-2">{label}</label>
      {rows ? <Textarea id={name} name={name} defaultValue={(p[name] as string) ?? ""} rows={rows} /> : <Input id={name} name={name} type={name.endsWith("Url") ? "url" : "text"} defaultValue={(p[name] as string) ?? ""} placeholder={name.endsWith("Url") ? "https://…" : ""} />}
      <FieldError name={name} />
    </div>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <Panel>
        <PanelHeader title="Project overview" sub={`Last updated ${fmt(p.updatedAt, ctx.user.timezone, "d MMM, HH:mm")}`} />
        <ActionForm action={saveProject} className="grid gap-4 p-4 sm:grid-cols-2">
          <input type="hidden" name="hackathonId" value={id} />
          <div className="sm:col-span-2">{T({ name: "name", label: "Project name" })}</div>
          <div className="sm:col-span-2">{T({ name: "problemStatement", label: "Problem statement", rows: 3 })}</div>
          <div className="sm:col-span-2">{T({ name: "solution", label: "Proposed solution", rows: 3 })}</div>
          <div className="sm:col-span-2">{T({ name: "description", label: "Project description", rows: 5 })}</div>
          <div className="sm:col-span-2">{T({ name: "techStack", label: "Technology stack" })}</div>
          {T({ name: "repoUrl", label: "GitHub repository" })}
          {T({ name: "deployUrl", label: "Deployment URL" })}
          {T({ name: "presentationUrl", label: "Presentation URL" })}
          {T({ name: "demoVideoUrl", label: "Demo video URL" })}
          <div className="sm:col-span-2"><SubmitButton pendingText="Saving…">Save project</SubmitButton></div>
        </ActionForm>
      </Panel>
      <aside className="flex flex-col gap-6">
        {links.length > 0 && (
          <Panel>
            <PanelHeader title="Quick links" />
            <ul className="divide-y divide-line">
              {links.map(([l, v]) => (
                <li key={l}>
                  <a href={v} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm hover:bg-sunken/60">
                    <span className="font-medium">{l}</span>
                    <span className="flex min-w-0 items-center gap-1 text-muted"><span className="truncate">{v.replace(/^https?:\/\//, "")}</span><ExternalLink className="size-3.5 shrink-0" /></span>
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <DocsPanel
          hackathonId={id}
          tz={ctx.user.timezone}
          docs={docs.map(({ doc, author }) => ({ id: doc.id, kind: doc.kind, title: doc.title, body: doc.body ?? "", url: doc.url ?? "", author: author ?? "Former member", updated: fmt(doc.updatedAt, ctx.user.timezone, "d MMM") }))}
        />
      </aside>
    </div>
  );
}
