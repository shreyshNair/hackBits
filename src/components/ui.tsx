import * as React from "react";
import Link from "next/link";
import { cn, initials, personHue, urgencyLabel, type Urgency } from "@/lib/utils";

/* ───── brand ───── */

export function Logo({ className, mark = "text-signal" }: { className?: string; mark?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[18px] font-medium tracking-[-0.02em]", className)}>
      <svg viewBox="0 0 20 20" className={cn("size-[18px]", mark)} aria-hidden>
        <path d="M5 15 15 5M7 5h8v8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      hackBits
    </span>
  );
}

/* ───── buttons ───── */

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const btn: Record<BtnVariant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/85 active:scale-[.98]",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-sunken active:scale-[.98]",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
  danger: "bg-surface text-bad border border-line-strong hover:bg-bad-soft",
};
const btnBase =
  "inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-[background-color,color,transform,box-shadow] duration-200 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";
const btnSize = { sm: "h-8 px-2.5 text-[13px]", md: "h-9 px-3.5 text-sm", lg: "h-11 px-6 text-[15px]" };

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof btnSize }) {
  return <button className={cn(btnBase, btn[variant], btnSize[size], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ComponentProps<typeof Link> & { variant?: BtnVariant; size?: keyof typeof btnSize }) {
  return <Link className={cn(btnBase, btn[variant], btnSize[size], className)} {...props} />;
}

/* ───── form fields ───── */

const control =
  "w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-muted/80 focus:border-signal focus:outline-none focus:ring-3 focus:ring-signal/15 aria-[invalid=true]:border-bad";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(control, "h-9", className)} {...props} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(control, "min-h-[84px] py-2 leading-relaxed", className)} {...props} />;
  },
);

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, ...props },
  ref,
) {
  return <select ref={ref} className={cn(control, "h-9 pr-8", className)} {...props} />;
});

export function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {children}
      {error ? <p className="text-[12.5px] text-bad">{error}</p> : hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Check({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1.5">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 size-4 accent-[var(--signal)]" />
      <span>
        <span className="block text-sm text-ink">{label}</span>
        {hint && <span className="block text-[12.5px] text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/* ───── surfaces ───── */

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[var(--radius-panel)] border border-line bg-surface", className)} {...props} />;
}

export function PanelHeader({ title, action, sub }: { title: React.ReactNode; action?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
      <div className="min-w-0">
        <h2 className="t-section truncate">{title}</h2>
        {sub && <p className="text-[12.5px] text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="t-display">{title}</h1>
        {sub && <p className="mt-1 max-w-[70ch] text-ink-2">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 px-5 py-8">
      <p className="t-section">{title}</p>
      {children && <p className="max-w-[60ch] text-sm text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/* ───── chips ───── */

type Tone = "neutral" | "signal" | "ok" | "warn" | "bad";
const tone: Record<Tone, string> = {
  neutral: "bg-info-soft text-ink-2",
  signal: "bg-signal-soft text-signal",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};
export function Chip({ t = "neutral", className, children }: { t?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[12px] font-medium whitespace-nowrap", tone[t], className)}>
      {children}
    </span>
  );
}

export const urgencyTone: Record<Urgency, Tone> = { completed: "ok", overdue: "bad", today: "bad", soon: "warn", upcoming: "neutral" };
export function UrgencyChip({ u }: { u: Urgency }) {
  return (
    <Chip t={urgencyTone[u]}>
      <span className={cn("size-1.5 rounded-full bg-current", u === "today" && "animate-pulse")} aria-hidden />
      {urgencyLabel[u]}
    </Chip>
  );
}

export const regTone = { registered: "ok", in_progress: "signal", not_started: "neutral", issue: "bad", not_participating: "neutral" } as const;

/* ───── people ───── */

export function Avatar({ id, name, size = 26, className }: { id: string; name: string; size?: number; className?: string }) {
  const h = personHue(id);
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold select-none", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: `oklch(0.9 0.06 ${h})`,
        color: `oklch(0.35 0.12 ${h})`,
      }}
    >
      <span aria-hidden="true">{initials(name)}</span>
    </span>
  );
}

/**
 * The roster bar: one segment per participating teammate. Filled = registered,
 * hatched = in progress, red outline = issue. Opted-out members are not shown.
 */
export function RosterBar({
  members,
  className,
  showNames = false,
}: {
  members: { id: string; name: string; status: string }[];
  className?: string;
  showNames?: boolean;
}) {
  const shown = members.filter((m) => m.status !== "not_participating");
  return (
    <div className={cn("flex gap-1", className)} role="img" aria-label={shown.map((m) => `${m.name}: ${m.status.replaceAll("_", " ")}`).join(", ")}>
      {shown.map((m) => (
        <div key={m.id} className="min-w-0 flex-1">
          <div
            className={cn(
              "h-2 rounded-full",
              m.status === "registered" && "bg-ok",
              m.status === "in_progress" && "bg-[repeating-linear-gradient(135deg,var(--signal)_0_3px,transparent_3px_6px)] ring-1 ring-signal/50 ring-inset",
              m.status === "not_started" && "bg-line-strong/60",
              m.status === "issue" && "bg-bad-soft ring-1 ring-bad ring-inset",
            )}
          />
          {showNames && <p className="mt-1 truncate text-[11.5px] text-muted">{m.name.split(" ")[0]}</p>}
        </div>
      ))}
    </div>
  );
}

export function Progress({
  value,
  className,
  toneClass = "bg-signal",
  label,
}: {
  value: number;
  className?: string;
  toneClass?: string;
  label?: string;
}) {
  return (
    <div
      className={cn("h-1.5 overflow-hidden rounded-full bg-sunken", className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn("h-full rounded-full transition-[width]", toneClass)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string }) {
  const inner = (
    <>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="t-count mt-0.5 text-[26px] leading-none">{value}</p>
      {hint && <p className="mt-1.5 text-[12.5px] text-ink-2">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="block px-4 py-3 transition-colors hover:bg-sunken/60">
      {inner}
    </Link>
  ) : (
    <div className="px-4 py-3">{inner}</div>
  );
}
