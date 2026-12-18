import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TZDate } from "@date-fns/tz";
import { addDays, addMonths, startOfMonth, startOfWeek, format, isSameMonth } from "date-fns";
import { requireActiveTeam } from "@/lib/team";
import { loadWorkspace } from "@/lib/queries";
import { fmt, urgencyOf, cn } from "@/lib/utils";
import { EVENT_KIND_LABEL, type CalEvent, type EventKind } from "@/lib/domain";
import { Panel, PanelHeader, PageHeader, UrgencyChip, Select, Button, Empty } from "@/components/ui";
import { EventForm, EventDelete, ScrollIntoViewOnChange } from "@/components/events";

export const metadata = { title: "Calendar" };

const KIND_COLOR: Record<EventKind, string> = {
  registration: "#6A4BF5",
  application: "#B15CE0",
  submission: "#0E9384",
  event: "#475467",
  milestone: "#C11574",
  meeting: "#D4477A",
  results: "#C98300",
  task: "#667085",
};

type SP = { view?: string; date?: string; day?: string; h?: string; kind?: string };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await requireActiveTeam();
  const tz = ctx.user.timezone;
  const { calEvents, hackathons, teamEvents } = await loadWorkspace(ctx.team.id);
  const now = new Date();
  const view = sp.view === "week" || sp.view === "agenda" ? sp.view : "month";

  const today = new TZDate(now, tz);
  const anchor = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? new TZDate(+sp.date.slice(0, 4), +sp.date.slice(5, 7) - 1, +sp.date.slice(8, 10), 12, 0, 0, tz) : today;
  const key = (d: Date) => format(new TZDate(d, tz), "yyyy-MM-dd");

  const events = calEvents.filter((e) => (!sp.h || e.hackathonId === sp.h) && (!sp.kind || e.kind === sp.kind || (sp.kind === "meeting" && e.kind === "milestone" && !e.hackathonName)));
  const byDay = new Map<string, CalEvent[]>();
  for (const e of events) {
    const k = key(e.at);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }

  const q = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/calendar?${p.toString()}`;
  };

  let days: TZDate[] = [];
  let title = "";
  let prev = "";
  let next = "";
  if (view === "month") {
    const first = startOfMonth(anchor);
    const start = startOfWeek(first, { weekStartsOn: 1 });
    days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    title = format(anchor, "MMMM yyyy");
    prev = format(addMonths(anchor, -1), "yyyy-MM-dd");
    next = format(addMonths(anchor, 1), "yyyy-MM-dd");
  } else if (view === "week") {
    const start = startOfWeek(anchor, { weekStartsOn: 1 });
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    title = `${format(days[0], "d MMM")} – ${format(days[6], "d MMM yyyy")}`;
    prev = format(addDays(anchor, -7), "yyyy-MM-dd");
    next = format(addDays(anchor, 7), "yyyy-MM-dd");
  }
  const todayKey = format(today, "yyyy-MM-dd");
  const selected = sp.day && byDay.has(sp.day) ? sp.day : null;
  const agenda = events.filter((e) => e.at.getTime() >= now.getTime() - 7 * 864e5).slice(0, 80);

  const Ev = ({ e, compact }: { e: CalEvent; compact?: boolean }) => {
    const u = e.isDeadline ? urgencyOf(e.at, tz, now, e.completed) : e.at < now ? "completed" : "upcoming";
    return (
      <Link
        href={e.href}
        title={`${e.hackathonName ? e.hackathonName + " — " : ""}${e.title} · ${fmt(e.at, tz, "HH:mm")}`}
        className={cn(
          "block truncate rounded-[5px] border-l-[3px] bg-sunken/70 px-1.5 py-0.5 text-[11.5px] leading-tight hover:bg-sunken",
          e.completed && "line-through opacity-60",
          (u === "overdue" || u === "today") && e.isDeadline && "bg-bad-soft text-bad",
          compact ? "" : "py-1 text-[12.5px]",
        )}
        style={{ borderLeftColor: KIND_COLOR[e.kind] }}
      >
        <span className="tabular-nums text-muted">{fmt(e.at, tz, "HH:mm")}</span> {e.hackathonName ? `${e.hackathonName}: ` : ""}
        {e.title}
      </Link>
    );
  };

  return (
    <>
      <PageHeader title="Calendar" sub={`Every deadline, milestone and meeting for ${ctx.team.name}. Times in ${tz}.`} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[var(--radius-control)] border border-line bg-sunken p-0.5 text-sm">
          {(["month", "week", "agenda"] as const).map((v) => (
            <Link
              key={v}
              href={q({ view: v, day: undefined })}
              aria-current={view === v ? "page" : undefined}
              className={cn("rounded-[5px] px-3 py-1 capitalize text-muted", view === v && "bg-surface font-semibold text-ink shadow-sm")}
            >
              {v}
            </Link>
          ))}
        </div>
        {view !== "agenda" && (
          <div className="flex items-center gap-1">
            <Link href={q({ date: prev, day: undefined })} className="grid size-8 place-items-center rounded-md hover:bg-sunken" aria-label="Previous">
              <ChevronLeft className="size-4" />
            </Link>
            <Link href={q({ date: todayKey, day: undefined })} className="rounded-md px-2 py-1 text-sm hover:bg-sunken">
              Today
            </Link>
            <Link href={q({ date: next, day: undefined })} className="grid size-8 place-items-center rounded-md hover:bg-sunken" aria-label="Next">
              <ChevronRight className="size-4" />
            </Link>
            <h2 className="t-title ml-2">{title}</h2>
          </div>
        )}
        <form className="ml-auto flex flex-wrap gap-2">
          <input type="hidden" name="view" value={view} />
          {sp.date && <input type="hidden" name="date" value={sp.date} />}
          {sp.day && <input type="hidden" name="day" value={sp.day} />}
          <Select name="h" defaultValue={sp.h ?? ""} aria-label="Filter by hackathon" className="w-auto max-w-[200px]">
            <option value="">All hackathons</option>
            {hackathons.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </Select>
          <Select name="kind" defaultValue={sp.kind ?? ""} aria-label="Filter by type" className="w-auto">
            <option value="">All types</option>
            {Object.entries(EVENT_KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </Select>
          <Button variant="secondary">Filter</Button>
        </form>
      </div>

      <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
        {Object.entries(EVENT_KIND_LABEL).filter(([k]) => k !== "milestone").map(([k, l]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: KIND_COLOR[k as EventKind] }} />
            {l}
          </span>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {view === "agenda" ? (
            <Panel>
              {agenda.length === 0 ? (
                <Empty title="Nothing scheduled">Add dates to a hackathon or schedule a team meeting.</Empty>
              ) : (
                <ol className="divide-y divide-line">
                  {agenda.map((e) => (
                    <li key={e.id} className="grid grid-cols-[84px_1fr_auto] items-center gap-3 px-4 py-2.5">
                      <div className="text-[12.5px] leading-tight">
                        <p className="font-semibold">{fmt(e.at, tz, "EEE d MMM")}</p>
                        <p className="tabular-nums text-muted">{fmt(e.at, tz, "HH:mm")}</p>
                      </div>
                      <Link href={e.href} className="flex min-w-0 items-center gap-2.5 hover:underline">
                        <span className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: KIND_COLOR[e.kind] }} />
                        <span className="min-w-0">
                          <span className={cn("block truncate font-medium", e.completed && "line-through opacity-60")}>{e.title}</span>
                          <span className="block truncate text-[12.5px] text-muted">{e.hackathonName ?? EVENT_KIND_LABEL[e.kind]}</span>
                        </span>
                      </Link>
                      {e.isDeadline ? <UrgencyChip u={urgencyOf(e.at, tz, now, e.completed)} /> : <span className="text-[12px] text-muted">{EVENT_KIND_LABEL[e.kind]}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          ) : (
            <Panel className="overflow-hidden">
              <div className="grid grid-cols-7 border-b border-line bg-sunken/50 text-center text-[12px] text-muted">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="py-2">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-px bg-line">
                {days.map((d) => {
                  const k = format(d, "yyyy-MM-dd");
                  const evs = byDay.get(k) ?? [];
                  const out = view === "month" && !isSameMonth(d, anchor);
                  const maxVisible = view === "month" ? 3 : 12;
                  return (
                    <div key={k} className={cn("flex flex-col gap-1 bg-surface p-1.5", view === "month" ? "min-h-[92px] sm:min-h-[112px]" : "min-h-[320px]", out && "bg-paper", selected === k && "ring-2 ring-signal ring-inset")}>
                      <Link
                        href={q({ day: k })}
                        scroll={false}
                        className={cn(
                          "grid size-6 place-items-center self-start rounded-full text-[12px] tabular-nums hover:bg-sunken",
                          out && "text-muted/60",
                          k === todayKey && "bg-signal font-bold text-signal-ink hover:bg-signal",
                        )}
                        aria-label={`Show ${format(d, "EEEE d MMMM")}`}
                      >
                        {format(d, "d")}
                      </Link>
                      <div className="hidden flex-col gap-0.5 sm:flex">
                        {evs.slice(0, maxVisible).map((e) => (
                          <Ev key={e.id} e={e} compact />
                        ))}
                        {evs.length > maxVisible && (
                          <Link href={q({ day: k })} scroll={false} className="px-1 text-[11px] text-muted hover:text-ink">
                            +{evs.length - maxVisible} more
                          </Link>
                        )}
                      </div>
                      {evs.length > 0 && (
                        <div
                          role="img"
                          aria-label={`${evs.length} event${evs.length === 1 ? "" : "s"}: ${evs.slice(0, 5).map((e) => e.title).join(", ")}${evs.length > 5 ? ` and ${evs.length - 5} more` : ""}`}
                          className="flex flex-wrap items-center gap-1 sm:hidden"
                        >
                          <span className="text-[10px] font-semibold tabular-nums text-muted">{evs.length}</span>
                          {evs.slice(0, 4).map((e) => (
                            <span key={e.id} className="size-1.5 rounded-full" style={{ background: KIND_COLOR[e.kind] }} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          {selected && (
            <ScrollIntoViewOnChange watch={selected}>
              <Panel>
                <PanelHeader title={fmt(new TZDate(selected + "T12:00:00", tz), tz, "EEEE d MMMM")} action={<Link href={q({ day: undefined })} scroll={false} className="text-[13px] text-muted hover:text-ink">Close</Link>} />
                <ul className="flex flex-col gap-1.5 p-3">
                  {(byDay.get(selected) ?? []).map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1"><Ev e={e} /></div>
                      {e.isDeadline && <UrgencyChip u={urgencyOf(e.at, tz, now, e.completed)} />}
                    </li>
                  ))}
                </ul>
              </Panel>
            </ScrollIntoViewOnChange>
          )}
          <Panel>
            <PanelHeader title="Coming up" sub="Next open deadlines" />
            <ul className="divide-y divide-line">
              {calEvents
                .filter((e) => e.isDeadline && !e.completed && e.at > now)
                .slice(0, 6)
                .map((e) => (
                  <li key={e.id}>
                    <Link href={e.href} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm hover:bg-sunken/60">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{e.hackathonName}</span>
                        <span className="block text-[12.5px] text-muted">{e.title} · {fmt(e.at, tz, "d MMM, HH:mm")}</span>
                      </span>
                      <UrgencyChip u={urgencyOf(e.at, tz, now)} />
                    </Link>
                  </li>
                ))}
            </ul>
          </Panel>
          <Panel>
            <PanelHeader title="Schedule a team meeting" />
            <div className="p-4">
              <EventForm hackathons={hackathons.map((h) => ({ id: h.id, name: h.name }))} />
            </div>
            {teamEvents.filter((e) => e.startsAt > now).length > 0 && (
              <ul className="divide-y divide-line border-t border-line">
                {teamEvents
                  .filter((e) => e.startsAt > now)
                  .slice(0, 6)
                  .map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{e.title}</span>
                        <span className="block text-[12.5px] text-muted">
                          {fmt(e.startsAt, tz)}{e.endsAt ? ` – ${fmt(e.endsAt, tz)}` : ""}
                        </span>
                      </span>
                      <EventDelete id={e.id} title={e.title} type={e.type} />
                    </li>
                  ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
