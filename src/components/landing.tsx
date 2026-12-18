"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Plus,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import Lenis from "lenis";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui";

/* ───────────────────────── page ───────────────────────── */

export function Landing() {
  const rootRef = useRef<HTMLDivElement>(null);

  // One scroll loop drives every scroll-linked value; one observer handles every reveal.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const tracked = Array.from(root.querySelectorAll<HTMLElement>("[data-progress]"));
    const nav = root.querySelector<HTMLElement>(".hb-nav");
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const y = window.scrollY;
      root.style.setProperty("--hero", Math.min(1, y / (vh * 0.75)).toFixed(4));
      nav?.setAttribute("data-scrolled", String(y > 40));
      for (const el of tracked) {
        const r = el.getBoundingClientRect();
        const p = (vh - r.top) / (vh + r.height);
        el.style.setProperty("--pr", Math.max(0, Math.min(1, p)).toFixed(4));
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    root.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

    // Eased, slightly heavier wheel scrolling. Touch keeps native momentum; reduced motion keeps native scroll.
    const lenis = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? null
      : new Lenis({ autoRaf: true, lerp: 0.075, wheelMultiplier: 0.85, anchors: true });
    lenis?.on("scroll", schedule);

    schedule();
    const late = window.setTimeout(schedule, 150);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      io.disconnect();
      lenis?.destroy();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div ref={rootRef} className="hb min-h-dvh">
      <Nav />

      {/* ── hero: grey stage, laptop, dunes ── */}
      <section className="hb-stage relative">
        <div className="hb-intro mx-auto flex max-w-[860px] flex-col items-center px-6 pt-36 text-center sm:pt-40">
          <p className="hb-eyebrow text-white/75">Mission control for hackathon teams</p>
          <h1 className="mt-5 text-[clamp(2.7rem,7vw,5.4rem)] leading-[1.02] font-light tracking-[-0.045em] text-white">
            Less scrambling.
            <br />
            More shipping.
          </h1>
          <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-white/80 sm:text-base">
            One workspace for registrations, deadlines, tasks and submissions, so your team spends the weekend building.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <PillLink href="/signup" tone="dark">
              Create your team
            </PillLink>
            <PillLink href="/login" tone="glass">
              I have an invite code
            </PillLink>
          </div>
        </div>

        <div className="hb-device-in relative z-0 mx-auto mt-16 w-full max-w-[1120px] px-4 sm:px-8">
          <div className="hb-laptop">
            <div className="rounded-[clamp(12px,2vw,26px)] bg-[#141414] p-[0.9%] shadow-[0_70px_140px_-40px_rgba(0,0,0,.75)] ring-1 ring-white/10">
              <div className="relative aspect-[16/10] overflow-hidden rounded-[clamp(8px,1.4vw,18px)]">
                <DashboardMock />
              </div>
            </div>
          </div>
        </div>

        <Dunes />
      </section>

      {/* ── platform statement ── */}
      <section id="platform" className="relative z-20 scroll-mt-24 px-6 pt-10 pb-24 sm:px-10 sm:pt-16">
        <div className="mx-auto grid max-w-[1200px] gap-10 md:grid-cols-[1fr_2fr]">
          <p className="hb-eyebrow pt-3 text-white/40" data-reveal>
            01 / The platform
          </p>
          <div>
            <Statement text="Great hackathons feel effortless. hackBits brings links, teammates and deadlines into one coordinated flow." />
            <p className="mt-10 ml-auto max-w-[40ch] text-[14px] leading-relaxed text-white/55 md:mr-6" data-reveal>
              Fewer group-chat scrolls. No more &ldquo;wait, did you register?&rdquo; A shared place for the work around every
              build, with your team in control.
            </p>
          </div>
        </div>

        <div className="mx-auto mt-24 grid max-w-[1200px] gap-y-12 sm:grid-cols-3">
          <Stat label="One shared workspace" to={1} pad />
          <Stat label="Things it tracks for you" to={4} pad delay={120} />
          <Stat label="Reminders only to who's left" to={100} suffix="%" delay={240} />
        </div>
      </section>

      {/* ── workspace monitor ── */}
      <section
        data-progress
        className="relative overflow-hidden bg-[linear-gradient(180deg,#050505_0%,#17191c_22%,#4b5057_62%,#7d828a_100%)] pt-24 pb-0"
      >
        <div className="mx-auto max-w-[1200px] px-6 sm:px-10">
          <p className="hb-eyebrow text-white/40" data-reveal>
            02 / The workspace
          </p>
          <h2 className="mt-5 max-w-[18ch] text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.05] font-light tracking-[-0.04em]" data-reveal>
            Every hackathon, every teammate, one screen.
          </h2>
        </div>
        <div className="relative mt-16 pl-6 sm:pl-10 lg:pl-[max(2.5rem,calc((100vw-1200px)/2))]">
          <div className="pointer-events-none absolute top-1/4 left-1/3 h-[60%] w-[60%] rounded-full bg-[#ff6a13]/25 blur-[120px]" aria-hidden />
          <div className="hb-monitor relative w-[125%] max-w-[1240px] sm:w-[100%]">
            <div className="rounded-t-[clamp(12px,1.8vw,24px)] bg-[#0e0e0e] p-[0.7%] pb-0 ring-1 ring-white/10">
              <div className="relative aspect-[16/9] overflow-hidden rounded-t-[clamp(8px,1.2vw,16px)]">
                <DashboardMock sidebar />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── features ── */}
      <section id="features" className="scroll-mt-24 bg-[#050505] px-6 py-28 sm:px-10">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="hb-eyebrow text-white/40" data-reveal>
                03 / What it handles
              </p>
              <h2 className="mt-5 max-w-[20ch] text-[clamp(2rem,4vw,3.2rem)] leading-[1.05] font-light tracking-[-0.04em]" data-reveal>
                The busywork around building, handled.
              </h2>
            </div>
            <p className="max-w-[36ch] text-[14px] leading-relaxed text-white/55" data-reveal>
              Try them. Each card works the way it does inside the app.
            </p>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-5">
            <Card className="md:col-span-3" title="Every link, one list" body="Paste the same hackathon twice and hackBits tells you who already added it.">
              <LinksVisual />
            </Card>
            <Card className="md:col-span-2" title="Registered means everyone" body="The team only counts as registered once every member is. Tap the names." delay={100}>
              <RosterVisual />
            </Card>
            <Card className="md:col-span-2" title="Deadlines in your timezone" body="One shared calendar, shown in each teammate's own time." delay={0}>
              <ZonesVisual />
            </Card>
            <Card className="md:col-span-3" title="Reminders that know who's left" body="Only the people who still need to act get an email, until they do." delay={100}>
              <ReminderVisual />
            </Card>
          </div>
        </div>
      </section>

      {/* ── how it works ── */}
      <section id="how" data-progress className="scroll-mt-24 border-t border-white/[0.07] bg-[#050505] px-6 py-28 sm:px-10">
        <div className="mx-auto max-w-[1200px]">
          <p className="hb-eyebrow text-white/40" data-reveal>
            04 / How it works
          </p>
          <h2 className="mt-5 max-w-[18ch] text-[clamp(2rem,4vw,3.2rem)] leading-[1.05] font-light tracking-[-0.04em]" data-reveal>
            Set up before kickoff, in three steps.
          </h2>
          <div className="relative mt-16">
            <div className="absolute top-[19px] right-0 left-0 hidden h-px bg-white/10 md:block" aria-hidden>
              <div
                className="h-full origin-left bg-gradient-to-r from-[#ff7a24] to-[#ffb36b]"
                style={{ transform: "scaleX(clamp(0, calc((var(--pr) - 0.25) * 2.6), 1))" }}
              />
            </div>
            <ol className="grid gap-10 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} data-reveal style={{ "--d": `${i * 120}ms` } as React.CSSProperties}>
                  <span className="relative grid size-10 place-items-center rounded-full bg-[#050505] text-[13px] ring-1 ring-white/20">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-6 text-[20px] font-normal tracking-[-0.02em]">{s.title}</h3>
                  <p className="mt-2 max-w-[34ch] text-[14px] leading-relaxed text-white/55">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── faq ── */}
      <section id="faq" className="scroll-mt-24 bg-[#050505] px-6 pb-28 sm:px-10">
        <div className="mx-auto grid max-w-[1200px] gap-10 border-t border-white/[0.07] pt-24 md:grid-cols-[1fr_2fr]">
          <div>
            <p className="hb-eyebrow text-white/40" data-reveal>
              05 / Questions
            </p>
            <h2 className="mt-5 text-[clamp(1.8rem,3.2vw,2.6rem)] leading-[1.08] font-light tracking-[-0.04em]" data-reveal>
              Before you invite the team.
            </h2>
          </div>
          <Faq />
        </div>
      </section>

      {/* ── closing ── */}
      <section className="bg-[#050505] px-3 pb-3 sm:px-4 sm:pb-4">
        <div className="hb-stage relative overflow-hidden rounded-[clamp(20px,3vw,36px)] px-6 pt-24 pb-10 text-center" data-reveal>
          <p className="hb-eyebrow text-white/75">Ready when your team is</p>
          <h2 className="mx-auto mt-5 max-w-[16ch] text-[clamp(2.3rem,5.6vw,4.4rem)] leading-[1.02] font-light tracking-[-0.045em] text-white">
            Your next hackathon starts with one invite code.
          </h2>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <PillLink href="/signup" tone="dark">
              Create your team
            </PillLink>
            <PillLink href="/login" tone="glass">
              Log in
            </PillLink>
          </div>
          <div className="mt-20 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_15%,black_85%,transparent)]">
            <div className="hb-marquee flex w-max gap-10 text-[clamp(1.6rem,3vw,2.4rem)] font-light tracking-[-0.03em] text-white/55">
              {[...MARQUEE, ...MARQUEE].map((w, i) => (
                <span key={i} className="flex items-center gap-10">
                  {w}
                  <span className="size-1.5 rounded-full bg-white/40" aria-hidden />
                </span>
              ))}
            </div>
          </div>
        </div>
        <footer className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-3 py-8 text-[13px] text-white/45">
          <Logo className="text-[16px] text-white/80" mark="text-[#ff7a24]" />
          <span>Built for teams of three, ready for more.</span>
          <div className="flex gap-5">
            <Link href="/login" className="transition-colors hover:text-white">
              Log in
            </Link>
            <Link href="/signup" className="transition-colors hover:text-white">
              Create account
            </Link>
          </div>
        </footer>
      </section>
    </div>
  );
}

const STEPS = [
  { title: "Create your team", body: "Name the workspace and get an invite code. Takes about two minutes." },
  { title: "Share the code", body: "Teammates join with the code and set their own timezone and email." },
  { title: "Drop in hackathons", body: "Paste links as you find them. Registrations, deadlines and reminders follow." },
];
const MARQUEE = ["Registrations", "Invite codes", "Deadlines", "Tasks", "Submissions", "Reminders", "Calendar"];

/* ───────────────────────── chrome ───────────────────────── */

function Nav() {
  const links = [
    ["Platform", "#platform"],
    ["Features", "#features"],
    ["How it works", "#how"],
    ["FAQ", "#faq"],
  ];
  return (
    <div className="fixed inset-x-0 top-4 z-50 px-3 sm:px-4">
      <nav className="hb-nav mx-auto flex h-14 max-w-[1120px] items-center justify-between rounded-full bg-[#0a0a0a]/90 pr-2 pl-5 ring-1 ring-white/10 backdrop-blur-xl">
        <Link href="/" aria-label="hackBits home">
          <Logo className="text-[16px] text-white" mark="text-white" />
        </Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="rounded-full px-3.5 py-1.5 text-[13px] text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white">
              {label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Link href="/login" className="hidden rounded-full px-3.5 py-2 text-[13px] text-white/70 transition-colors hover:text-white sm:block">
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-black transition-[transform,box-shadow] duration-300 hover:shadow-[0_0_0_4px_rgba(255,255,255,.12)] active:scale-[.97]"
          >
            Create account
          </Link>
        </div>
      </nav>
    </div>
  );
}

function PillLink({ href, tone, children }: { href: string; tone: "dark" | "glass"; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex h-12 items-center gap-2 rounded-full pr-2 pl-6 text-[14px] font-medium transition-[transform,background-color,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[.98]",
        tone === "dark"
          ? "bg-[#0a0a0a] text-white shadow-[0_14px_30px_-12px_rgba(0,0,0,.6)] hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,.7)]"
          : "bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-md hover:bg-white/25",
      )}
    >
      {children}
      <span
        className={cn(
          "grid size-8 place-items-center rounded-full transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:rotate-45",
          tone === "dark" ? "bg-white text-black" : "bg-white/20",
        )}
        aria-hidden
      >
        <ArrowUpRight className="size-4" />
      </span>
    </Link>
  );
}

/** Layered black dunes that rise over the laptop and drift apart on scroll. */
function Dunes() {
  const layers = [
    {
      d: "M0 250 C 220 170 420 140 640 200 C 860 262 1010 180 1190 140 C 1310 114 1390 126 1440 146 L1440 560 L0 560Z",
      from: "#3b3b3b",
      to: "#0a0a0a",
      speed: -30,
    },
    {
      d: "M0 330 C 200 270 390 236 580 290 C 780 346 960 300 1130 246 C 1270 204 1370 214 1440 236 L1440 560 L0 560Z",
      from: "#2b2b2b",
      to: "#070707",
      speed: -60,
    },
    {
      d: "M0 430 C 250 360 520 352 770 396 C 990 434 1210 376 1440 340 L1440 560 L0 560Z",
      from: "#1d1d1d",
      to: "#050505",
      speed: -95,
    },
  ];
  return (
    <div className="pointer-events-none relative z-10 -mt-[min(30vw,380px)] -mb-[min(12vw,170px)] h-[min(42vw,560px)]" aria-hidden>
      <div className="absolute inset-x-0 bottom-0 h-[45%] bg-[#050505]" />
      <svg viewBox="0 0 1440 560" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          {layers.map((l, i) => (
            <linearGradient key={i} id={`dune-${i}`} x1="0" y1="0" x2="0.15" y2="1">
              <stop offset="0" stopColor={l.from} />
              <stop offset="0.45" stopColor={l.to} />
              <stop offset="1" stopColor="#050505" />
            </linearGradient>
          ))}
          <linearGradient id="dune-crest" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {layers.map((l, i) => (
          <g key={i} className="hb-dune" style={{ transform: `translateY(calc(var(--hero) * ${l.speed}px))` }}>
            <path d={l.d} fill={`url(#dune-${i})`} />
            <path d={l.d.split(" L1440")[0]} fill="none" stroke="url(#dune-crest)" strokeWidth="1.2" />
          </g>
        ))}
      </svg>
      <div className="absolute inset-x-0 -bottom-px h-1/2 bg-gradient-to-b from-transparent to-[#050505]" />
    </div>
  );
}

/* ───────────────────────── product mockup ───────────────────────── */

const BARS = [
  [3, 4, 3, 5, 4, 6, 5, 4, 6, 7, 5, 6, 8, 7, 6, 8, 9, 8],
  [2, 3, 2, 4, 3, 3, 5, 4, 4, 5, 6, 5, 5, 7, 6, 7, 6, 8],
  [5, 6, 5, 6, 7, 6, 7, 8, 7, 8, 8, 9, 8, 9, 9, 9, 10, 10],
];
const MOCK_STATS = [
  { label: "Hackathons tracked", value: "12", delta: "+3 this month" },
  { label: "Tasks done this week", value: "86", delta: "+24% vs last week" },
  { label: "Team registered", value: "100%", delta: "3 of 3 members" },
];

/** The hackBits dashboard, drawn in em units so it scales with whatever frame holds it. */
function DashboardMock({ sidebar = false }: { sidebar?: boolean }) {
  return (
    <div className="absolute inset-0 [container-type:inline-size]">
      <div className="relative h-full overflow-hidden bg-[#0b0b0b] text-[#f5f5f4]" style={{ fontSize: "calc(100cqw / 100)" }}>
        <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_88%_0%,rgba(255,106,19,.38),transparent_65%),radial-gradient(50%_50%_at_10%_100%,rgba(255,255,255,.05),transparent_70%)]" />
        <div className="relative flex h-full">
          {sidebar && (
            <aside className="flex w-[17em] shrink-0 flex-col gap-[2.2em] border-r border-white/[0.07] p-[2em]">
              <span className="flex items-center gap-[.6em]">
                <ArrowUpRight className="size-[2em] text-[#ff7a24]" />
                <span className="text-[1.7em] tracking-[-0.02em]">hackBits</span>
              </span>
              <p className="text-[1.15em] leading-snug text-white/50">Hackathons, handled as a team.</p>
              <ul className="flex flex-col gap-[.5em]">
                {[
                  [LayoutDashboard, "Overview", true],
                  [Trophy, "Hackathons", false, 4],
                  [ListChecks, "Tasks", false],
                  [CalendarDays, "Calendar", false],
                  [Users, "Team", false],
                  [KeyRound, "Codes & links", false],
                ].map(([Icon, label, active, badge]) => {
                  const I = Icon as typeof Trophy;
                  return (
                    <li
                      key={label as string}
                      className={cn("flex items-center gap-[.9em] rounded-[1em] px-[1em] py-[.8em]", active ? "bg-white/[0.08]" : "text-white/55")}
                    >
                      <I className="size-[1.5em] shrink-0" />
                      <span className="flex-1 text-[1.2em]">{label as string}</span>
                      {badge ? <span className="rounded-full bg-white/10 px-[.6em] text-[1em]">{badge as number}</span> : null}
                    </li>
                  );
                })}
              </ul>
            </aside>
          )}

          <div className="flex min-w-0 flex-1 flex-col gap-[2em] p-[2.4em]">
            {/* top bar */}
            <div className="flex items-center justify-between gap-[1em]">
              {!sidebar && (
                <span className="flex items-center gap-[.5em]">
                  <ArrowUpRight className="size-[2em]" />
                  <span className="text-[1.6em] tracking-[-0.02em]">hackBits</span>
                </span>
              )}
              <div className="flex rounded-full bg-white/[0.06] p-[.3em] ring-1 ring-white/[0.06]">
                {["Overview", "Hackathons", "Tasks", "Team", "Calendar"].map((t, i) => (
                  <span key={t} className={cn("rounded-full px-[1.1em] py-[.45em] text-[1.1em]", i === 0 ? "bg-white text-black" : "text-white/60")}>
                    {t}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-[.8em]">
                {[Search, Bell].map((I, i) => (
                  <span key={i} className="grid size-[3em] place-items-center rounded-full bg-white/[0.06] ring-1 ring-white/[0.06]">
                    <I className="size-[1.4em] text-white/70" />
                  </span>
                ))}
                <span className="flex items-center gap-[.7em]">
                  <span className="grid size-[3.2em] place-items-center rounded-full bg-gradient-to-br from-[#ffb36b] to-[#c2320a] text-[1.1em] font-medium">P</span>
                  <span className="leading-tight">
                    <span className="block text-[1.1em]">Priya Shah</span>
                    <span className="block text-[.95em] text-white/45">Team lead</span>
                  </span>
                </span>
              </div>
            </div>

            {/* title */}
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[2.7em] leading-none font-light tracking-[-0.03em]">Team command center</p>
                <p className="mt-[.5em] text-[1.2em] text-white/50">Every hackathon. One coordinated team.</p>
              </div>
              <span className="flex items-center gap-[.5em] rounded-full bg-white/[0.06] px-[1em] py-[.5em] text-[1.05em] text-white/70 ring-1 ring-white/[0.06]">
                <CalendarDays className="size-[1.2em]" /> This week
              </span>
            </div>

            {/* cards */}
            <div className="grid flex-1 grid-cols-[1fr_1fr_1fr_.82fr_.82fr] gap-[1.2em]">
              {MOCK_STATS.map((s, i) => (
                <div key={s.label} className="hb-glass flex flex-col rounded-[1.6em] p-[1.4em]">
                  <div className="flex items-center justify-between">
                    <span className="text-[1.1em] text-white/70">{s.label}</span>
                    <span className="grid size-[2.2em] place-items-center rounded-full bg-white/[0.07]">
                      <ArrowUpRight className="size-[1.1em] text-white/70" />
                    </span>
                  </div>
                  <span className="mt-[.5em] text-[3.6em] leading-none font-light tracking-[-0.04em]">{s.value}</span>
                  <span className="mt-[.8em] w-fit rounded-full bg-white/[0.07] px-[.8em] py-[.3em] text-[.95em] text-white/65">{s.delta}</span>
                  <div className="mt-auto flex h-[4.5em] items-end gap-[.25em] pt-[1em]">
                    {BARS[i].map((h, j) => (
                      <span key={j} className={cn("flex-1 rounded-[.2em]", j > 13 ? "bg-white/70" : "bg-white/20")} style={{ height: `${h * 10}%` }} />
                    ))}
                  </div>
                </div>
              ))}
              <div className="hb-ember flex flex-col justify-between rounded-[1.6em] p-[1.4em] shadow-[0_0_40px_-10px_rgba(255,106,19,.6)] ring-1 ring-white/20">
                <span className="flex items-center justify-between text-[1.1em]">
                  Momentum <ArrowUpRight className="size-[1.1em]" />
                </span>
                <span className="text-[1.45em] leading-snug">14 tasks moved to done today.</span>
              </div>
              <div className="hb-ember-2 flex flex-col justify-between rounded-[1.6em] p-[1.4em] ring-1 ring-white/15">
                <span className="flex items-center justify-between text-[1.1em]">
                  Needs attention <ArrowUpRight className="size-[1.1em]" />
                </span>
                <span className="text-[1.45em] leading-snug">Sam hasn&apos;t registered for Global AI Sprint.</span>
              </div>
            </div>

            {/* workflow */}
            <div className="hb-glass flex items-center gap-[2em] rounded-[1.6em] px-[1.6em] py-[1.3em]">
              <div className="shrink-0">
                <p className="text-[1.25em]">Connected workflow</p>
                <p className="text-[1em] text-white/45">From link to submission, shared by the team.</p>
              </div>
              <div className="relative flex flex-1 items-center justify-between">
                <span className="absolute inset-x-[2em] top-1/2 h-px bg-white/15" />
                {["Link shared", "Registered", "Building", "Submitted"].map((s, i) => (
                  <span
                    key={s}
                    className={cn(
                      "relative flex items-center gap-[.5em] rounded-full px-[1em] py-[.45em] text-[1em] ring-1",
                      i < 3 ? "bg-[#161616] ring-white/15" : "bg-[#ff7a24] text-black ring-transparent",
                    )}
                  >
                    {i < 3 && <Check className="size-[1.1em] text-[#ff9a4a]" />}
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── statement + stats ───────────────────────── */

function Statement({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <p data-progress className="text-[clamp(1.7rem,3.6vw,2.9rem)] leading-[1.14] font-light tracking-[-0.035em]">
      {words.map((w, i) => (
        <span key={i} className="hb-word" style={{ "--f": i / words.length } as React.CSSProperties}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}

function Stat({ label, to, suffix = "", pad, delay = 0 }: { label: string; to: number; suffix?: string; pad?: boolean; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const show = (n: number) => (pad ? String(n).padStart(2, "0") : String(n)) + suffix;

  useEffect(() => {
    const el = ref.current;
    const num = numRef.current;
    if (!el || !num) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    num.textContent = show(0);
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now() + delay;
      const tick = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - start) / 1400));
        num.textContent = show(Math.round(to * (1 - Math.pow(1 - t, 4))));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // show is derived from the props listed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, suffix, pad, delay]);

  return (
    <div ref={ref} className="border-white/10 sm:border-l sm:px-8 sm:first:border-l-0 sm:first:pl-0" data-reveal style={{ "--d": `${delay}ms` } as React.CSSProperties}>
      <p className="hb-eyebrow text-white/40">{label}</p>
      <span ref={numRef} className="mt-6 block text-[clamp(3.4rem,6vw,5rem)] leading-none font-light tracking-[-0.05em] tabular-nums">
        {show(to)}
      </span>
    </div>
  );
}

/* ───────────────────────── feature cards ───────────────────────── */

function Card({ title, body, className, delay = 0, children }: { title: string; body: string; className?: string; delay?: number; children: React.ReactNode }) {
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--sx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--sy", `${e.clientY - r.top}px`);
  };
  return (
    <div
      onPointerMove={onMove}
      data-reveal
      style={{ "--d": `${delay}ms` } as React.CSSProperties}
      className={cn("hb-spot hb-glass flex flex-col justify-between gap-8 rounded-[28px] p-6 transition-colors duration-500 hover:border-white/20 sm:p-8", className)}
    >
      <div>
        <h3 className="text-[20px] font-normal tracking-[-0.02em]">{title}</h3>
        <p className="mt-2 max-w-[42ch] text-[14px] leading-relaxed text-white/55">{body}</p>
      </div>
      {children}
    </div>
  );
}

const PEOPLE = [
  { name: "Priya", hue: "from-[#ffb36b] to-[#c2320a]" },
  { name: "Sam", hue: "from-[#d6d6d6] to-[#5b5b5b]" },
  { name: "Aarav", hue: "from-[#ff8a5c] to-[#7a1e05]" },
];
function Face({ name, dim }: { name: string; dim?: boolean }) {
  const p = PEOPLE.find((x) => x.name === name) ?? PEOPLE[0];
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br text-[12px] font-medium text-white transition-opacity duration-500", p.hue, dim && "opacity-40")}>
      {name[0]}
    </span>
  );
}

const LINKS = [
  { url: "devpost.com/global-ai-sprint", by: "Priya" },
  { url: "mlh.io/campus-build-week", by: "Sam" },
  { url: "devpost.com/global-ai-sprint?ref=chat", by: "Aarav" },
  { url: "lu.ma/climate-hack-26", by: "Priya" },
];
const bare = (u: string) => u.split("?")[0];

function LinksVisual() {
  const [step, setStep] = useState(2);
  const [flag, setFlag] = useState<{ url: string; by: string; n: number } | null>(null);
  const list = LINKS.slice(0, step).filter((l, i, all) => all.findIndex((o) => bare(o.url) === bare(l.url)) === i);
  const next = LINKS[step];
  const share = () => {
    if (!next) {
      setStep(2);
      setFlag(null);
      return;
    }
    const dup = list.find((l) => bare(l.url) === bare(next.url));
    setFlag(dup ? { url: dup.url, by: next.by, n: (flag?.n ?? 0) + 1 } : null);
    setStep(step + 1);
  };
  return (
    <div>
      <ul className="flex flex-col gap-2" aria-live="polite">
        {list.map((l) => {
          const hit = flag && bare(flag.url) === bare(l.url);
          return (
            <li
              key={hit ? `${l.url}-${flag.n}` : l.url}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3.5 py-3 ring-1 transition-colors duration-500",
                hit ? "animate-[hb-intro_.6s_cubic-bezier(.22,1,.36,1)] bg-[#ff7a24]/10 ring-[#ff7a24]/40" : "bg-white/[0.03] ring-white/[0.07]",
              )}
            >
              <Face name={l.by} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px]">{l.url}</p>
                <p className="text-[12px] text-white/45">{hit ? `${flag.by} shared it again. Already on the list.` : `Added by ${l.by}`}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-[12px] text-white/45">{list.length} hackathons on the list</span>
        <button
          onClick={share}
          className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-medium text-black transition-transform duration-300 hover:-translate-y-0.5 active:scale-[.97]"
        >
          <Plus className="size-3.5" />
          {next ? `Paste ${next.by}'s link` : "Start over"}
        </button>
      </div>
    </div>
  );
}

function RosterVisual() {
  const [done, setDone] = useState([true, false, true]);
  const all = done.every(Boolean);
  return (
    <div>
      <div className="flex flex-col gap-2">
        {PEOPLE.map((p, i) => (
          <button
            key={p.name}
            aria-pressed={done[i]}
            onClick={() => setDone(done.map((d, j) => (j === i ? !d : d)))}
            className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5 text-left ring-1 ring-white/[0.07] transition-colors duration-300 hover:bg-white/[0.06]"
          >
            <Face name={p.name} dim={!done[i]} />
            <span className="flex-1 text-[14px]">{p.name}</span>
            <span
              className={cn(
                "flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] transition-all duration-500",
                done[i] ? "bg-[#ff7a24]/15 text-[#ffab6b]" : "bg-white/[0.06] text-white/50",
              )}
            >
              {done[i] && <Check className="size-3" />}
              {done[i] ? "Registered" : "Not yet"}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#ff7a24] to-[#ffb36b] transition-[width] duration-700 ease-[cubic-bezier(.22,1,.36,1)]"
          style={{ width: `${(done.filter(Boolean).length / done.length) * 100}%` }}
        />
      </div>
      <p className="mt-3 text-[13px] text-white/60" aria-live="polite">
        {all ? "Team registered." : `${done.filter(Boolean).length} of 3 registered. The team isn't counted yet.`}
      </p>
    </div>
  );
}

const ZONES = [
  { city: "Bengaluru", tz: "Asia/Kolkata" },
  { city: "London", tz: "Europe/London" },
  { city: "San Francisco", tz: "America/Los_Angeles" },
];
const DUE = [
  { what: "Check-in call", at: "2026-12-19T13:30:00Z" },
  { what: "Demo video", at: "2026-12-20T02:00:00Z" },
  { what: "Submission closes", at: "2026-12-20T03:30:00Z" },
];

function ZonesVisual() {
  const [zone, setZone] = useState(0);
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONES[zone].tz }).format(new Date(iso));
  return (
    <div>
      <div role="radiogroup" aria-label="Show times for" className="relative grid grid-cols-3 rounded-full bg-white/[0.05] p-1 ring-1 ring-white/[0.07]">
        <span
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-white transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)]"
          style={{ transform: `translateX(${zone * 100}%)` }}
          aria-hidden
        />
        {ZONES.map((z, i) => (
          <button
            key={z.tz}
            role="radio"
            aria-checked={zone === i}
            onClick={() => setZone(i)}
            className={cn("relative truncate rounded-full px-2 py-1.5 text-[12px] transition-colors duration-300", zone === i ? "text-black" : "text-white/60 hover:text-white")}
          >
            {z.city}
          </button>
        ))}
      </div>
      <ul className="mt-4 flex flex-col">
        {DUE.map((d, i) => (
          <li key={d.what} className="flex items-baseline justify-between border-b border-white/[0.07] py-2.5 last:border-0">
            <span className={cn("text-[14px]", i === DUE.length - 1 && "text-[#ffab6b]")}>{d.what}</span>
            <span key={`${zone}`} className="animate-[hb-intro_.5s_cubic-bezier(.22,1,.36,1)] text-[14px] text-white/60 tabular-nums" suppressHydrationWarning>
              {fmt(d.at)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReminderVisual() {
  const [sent, setSent] = useState(false);
  return (
    <div className="grid gap-4 sm:grid-cols-[1.3fr_1fr] sm:items-center">
      <div className="relative">
        <div className="hb-ember absolute -inset-3 rounded-[26px] opacity-40 blur-2xl" aria-hidden />
        <div className="relative rounded-[20px] bg-[#f2f2f0] p-4 text-[#0a0a0a] shadow-[0_30px_60px_-20px_rgba(0,0,0,.8)]">
          <div className="flex items-center justify-between text-[12px] text-black/50">
            <span>To Sam</span>
            <span>07:05</span>
          </div>
          <div key={String(sent)} className="animate-[hb-intro_.6s_cubic-bezier(.22,1,.36,1)]">
            <p className="mt-2 text-[15px] font-medium">{sent ? "You're registered. Nice." : "Global AI Sprint closes in 6 hours"}</p>
            <p className="mt-1 text-[13px] text-black/60">
              {sent ? "No more reminders for this one. Your team is complete." : "You're the only one on your team who hasn't registered."}
            </p>
          </div>
          <button
            onClick={() => setSent(!sent)}
            className="mt-3 rounded-full bg-[#0a0a0a] px-4 py-2 text-[12px] font-medium text-white transition-transform duration-300 hover:-translate-y-0.5 active:scale-[.97]"
          >
            {sent ? "Undo" : "Mark me registered"}
          </button>
        </div>
      </div>
      <ul className="flex flex-col gap-2.5 text-[13px] text-white/55">
        {PEOPLE.map((p) => (
          <li key={p.name} className="flex items-center gap-2.5">
            <Face name={p.name} dim={p.name !== "Sam" || sent} />
            {p.name === "Sam" && !sent ? <span className="text-white">Sam gets the email</span> : `${p.name} is skipped`}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────── faq ───────────────────────── */

const FAQ = [
  ["Who is hackBits for?", "Hackathon teams, usually three to five people, who keep losing track of which events they're in and who still needs to register."],
  ["How do teammates join?", "You create the team and get an invite code. Anyone with the code joins the workspace and sets their own timezone."],
  ["Who gets reminder emails?", "Only the teammates who still need to act, like the one person who hasn't registered. Everyone else is left alone."],
  ["Can one person be on several teams?", "Yes. Switch between team workspaces from the sidebar, each with its own hackathons and tasks."],
  ["Does it work in dark mode?", "Yes. The app follows your system setting, and you can switch themes from the sidebar."],
];

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="border-t border-white/10">
      {FAQ.map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <div key={q} className="border-b border-white/10" data-reveal style={{ "--d": `${i * 60}ms` } as React.CSSProperties}>
            <button
              onClick={() => setOpen(isOpen ? -1 : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-6 py-6 text-left text-[17px] font-normal tracking-[-0.01em] transition-colors hover:text-white sm:text-[19px]"
            >
              {q}
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-white/20 transition-all duration-500 ease-[cubic-bezier(.22,1,.36,1)]",
                  isOpen && "rotate-45 bg-white text-black ring-white",
                )}
              >
                <Plus className="size-4" />
              </span>
            </button>
            <div className="hb-acc" data-open={isOpen}>
              <div>
                <p className="max-w-[56ch] pb-6 text-[15px] leading-relaxed text-white/55">{a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
