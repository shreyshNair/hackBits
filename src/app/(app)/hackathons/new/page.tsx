import { requireActiveTeam } from "@/lib/team";
import { createHackathon } from "@/actions/hackathons";
import { quickAdd, extractFromLink } from "@/actions/smart";
import { HackathonForm } from "@/components/hackathon-form";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Add hackathon" };

export default async function NewHackathon() {
  const ctx = await requireActiveTeam();
  return (
    <>
      <PageHeader title="Add a hackathon" sub={`Everyone in ${ctx.team.name} will see it and get a registration checklist row.`} />
      <HackathonForm action={createHackathon} mode="create" timezone={ctx.user.timezone} initial={{ mode: "online", status: "interested" }} quickAdd={quickAdd} extract={extractFromLink} />
    </>
  );
}
