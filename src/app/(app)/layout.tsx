import { requireActiveTeam, listMyTeams } from "@/lib/team";
import { unreadCount } from "@/lib/queries";
import { switchTeam } from "@/actions/team";
import { logout } from "@/actions/auth";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireActiveTeam();
  const [teams, unread] = await Promise.all([listMyTeams(ctx.user.id), unreadCount(ctx.user.id)]);
  return (
    <div className="min-h-dvh">
      <Sidebar
        user={{ id: ctx.user.id, name: ctx.user.name, email: ctx.user.email }}
        team={{ id: ctx.team.id, name: ctx.team.name }}
        teams={teams}
        unread={unread}
        switchTeam={switchTeam}
        logout={logout}
      />
      <main className="lg:pl-[240px]">
        <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</div>
      </main>
    </div>
  );
}
