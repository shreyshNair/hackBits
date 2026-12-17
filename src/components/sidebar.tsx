"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Trophy,
  CalendarDays,
  FolderKanban,
  ListChecks,
  Users,
  Bell,
  Settings,
  Menu,
  X,
  KeyRound,
  ChevronsUpDown,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./client";
import { Avatar } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/hackathons", label: "My Hackathons", icon: Trophy },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: ListChecks },
  { href: "/resources", label: "Codes & links", icon: KeyRound },
  { href: "/team", label: "Team", icon: Users },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  user,
  team,
  teams,
  unread,
  switchTeam,
  logout,
}: {
  user: { id: string; name: string; email: string };
  team: { id: string; name: string };
  teams: { id: string; name: string }[];
  unread: number;
  switchTeam: (fd: FormData) => Promise<void>;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [teamMenu, setTeamMenu] = useState(false);
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // While the mobile drawer is open: close on Escape, lock page scroll, and
  // move focus into the drawer. Cleanup restores scroll on close/unmount.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Return focus to the trigger once the drawer has closed.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
    } else if (wasOpen.current) {
      wasOpen.current = false;
      openBtnRef.current?.focus();
    }
  }, [open]);

  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(href + "/") || (href === "/hackathons" && path.startsWith("/hackathons"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            onClick={() => setOpen(false)}
            className={cn(
              "group flex h-9 items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-[14px] text-ink-2 transition-colors hover:bg-sunken hover:text-ink",
              active && "bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--line)]",
            )}
          >
            <Icon className={cn("size-4 text-muted group-hover:text-ink", active && "text-signal")} aria-hidden />
            <span className="flex-1">{label}</span>
            {href === "/notifications" && unread > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1.5 text-[11px] font-semibold text-signal-ink">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const body = (
    <div className="flex h-full flex-col gap-5 p-3">
      <div className="flex items-center justify-between px-1.5 pt-1">
        <Link href="/dashboard" className="text-[19px] font-extrabold tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
          hack<span className="text-signal">Bits</span>
        </Link>
        <button ref={closeBtnRef} className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="size-5" />
        </button>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => setTeamMenu((v) => !v)}
          aria-expanded={teamMenu}
          className="flex w-full items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-2 text-left hover:border-line-strong"
        >
          <span className="grid size-6 place-items-center rounded-md bg-ink text-[11px] font-bold text-paper">{team.name[0]?.toUpperCase()}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold">{team.name}</span>
            <span className="block text-[11.5px] text-muted">Team workspace</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted" />
        </button>
        {teamMenu && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 rounded-[var(--radius-control)] border border-line bg-surface p-1 shadow-lg">
            {teams.map((t) => (
              <form key={t.id} action={switchTeam}>
                <input type="hidden" name="teamId" value={t.id} />
                <button className={cn("w-full truncate rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-sunken", t.id === team.id && "font-semibold text-signal")}>
                  {t.name}
                </button>
              </form>
            ))}
            <Link href="/onboarding" className="block rounded-md px-2.5 py-1.5 text-sm text-ink-2 hover:bg-sunken">
              Create or join another team
            </Link>
          </div>
        )}
      </div>

      {nav}

      <div className="mt-auto flex flex-col gap-3 border-t border-line pt-3">
        <div className="flex items-center gap-2 px-1">
          <Avatar id={user.id} name={user.name} size={28} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold">{user.name}</p>
            <p className="truncate text-[11.5px] text-muted">{user.email}</p>
          </div>
          <form action={logout}>
            <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink" aria-label="Log out" title="Log out">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
        <ThemeToggle />
      </div>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur lg:hidden">
        <button ref={openBtnRef} onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <span className="text-[17px] font-extrabold" style={{ fontFamily: "var(--font-display)" }}>
          hack<span className="text-signal">Bits</span>
        </span>
        <span className="ml-auto min-w-0 truncate text-[13px] text-muted">{team.name}</span>
      </header>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[240px] border-r border-line bg-paper lg:block">{body}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 left-0 w-[264px] overflow-y-auto border-r border-line bg-paper shadow-xl"
          >
            {body}
          </aside>
        </div>
      )}
    </>
  );
}
