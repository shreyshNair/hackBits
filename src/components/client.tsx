"use client";

import * as React from "react";
import { useActionState, useEffect, useRef, createContext, useContext, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
import { useFormStatus } from "react-dom";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Check, Copy, Eye, EyeOff, Moon, Sun, Monitor, Loader2 } from "lucide-react";
import { Button } from "./ui";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validation";

/* ───── ActionForm: server action + inline errors + toast ───── */

const FormStateCtx = createContext<ActionState>(null);
export const useFormState = () => useContext(FormStateCtx);

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
  ...rest
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (s: ActionState) => void;
} & Omit<React.FormHTMLAttributes<HTMLFormElement>, "action">) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const bannerRef = useRef<HTMLParagraphElement>(null);
  const submittedRef = useRef<FormData | null>(null);
  const onSuccessRef = useRef(onSuccess);
  const hasFieldErrors = !!state?.fieldErrors && Object.keys(state.fieldErrors).length > 0;

  /** Re-apply what the user typed after React's automatic post-action reset. */
  const restoreSubmitted = () => {
    const form = ref.current;
    const sent = submittedRef.current;
    if (!form || !sent) return;
    for (const [key, value] of sent.entries()) {
      if (typeof value !== "string") continue;
      const el = form.elements.namedItem(key);
      // Named groups resolve to a RadioNodeList, which has no tagName. Duck-type
      // rather than referencing the global (it is absent in some engines).
      if (!el || !("tagName" in el)) continue;
      const tag = el.tagName;
      if (tag === "SELECT") {
        (el as HTMLSelectElement).value = value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (tag === "TEXTAREA" || tag === "INPUT") {
        const input = el as HTMLInputElement;
        if (["hidden", "checkbox", "radio", "file", "submit", "button"].includes(input.type)) continue;
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  };

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) ref.current?.reset();
      onSuccessRef.current?.(state);
    } else {
      if (state.error && !state.fieldErrors) toast.error(state.error);
      // React resets an uncontrolled <form action> once the action resolves, so a
      // rejected submit would blank the form. Write the submitted values back first.
      restoreSubmitted();
      // Failed submit: pull the alert into view on long forms, and focus it so
      // screen readers announce it (the banner has role="alert").
      bannerRef.current?.focus();
      bannerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [state, resetOnSuccess]);

  return (
    <FormStateCtx.Provider value={state}>
      <form
        ref={ref}
        action={formAction}
        className={className}
        // Snapshot synchronously: React reads the FormData itself immediately after.
        onSubmitCapture={() => {
          if (ref.current) submittedRef.current = new FormData(ref.current);
        }}
        {...rest}
      >
        {hasFieldErrors && (
          <p
            ref={bannerRef}
            role="alert"
            tabIndex={-1}
            className="mb-3 rounded-[var(--radius-control)] bg-bad-soft px-3 py-2 text-sm text-bad outline-none"
          >
            {state?.error ?? "Check the highlighted fields."}
          </p>
        )}
        {children}
      </form>
    </FormStateCtx.Provider>
  );
}

export function FieldError({ name }: { name: string }) {
  const s = useFormState();
  const msg = s?.fieldErrors?.[name];
  return msg ? <p className="text-[12.5px] text-bad">{msg}</p> : null;
}

export function SubmitButton({ children, pendingText, ...props }: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

/** Confirm before destructive submits. */
export function ConfirmButton({ message, children, ...props }: React.ComponentProps<typeof Button> & { message: string }) {
  return (
    <Button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}

/* ───── copy / reveal secrets ───── */

export function CopyButton({ value, label = "Copy", className }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-[var(--radius-control)] border border-line-strong bg-surface px-2 text-[12.5px] font-medium text-ink-2 hover:bg-sunken",
        done && "border-ok text-ok",
        className,
      )}
      onClick={async () => {
        try {
          if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
          await navigator.clipboard.writeText(value);
        } catch {
          // navigator.clipboard is missing on non-secure origins (plain HTTP).
          // Select the value instead so the user can copy it manually.
          fallbackRef.current?.remove();
          const ta = document.createElement("textarea");
          ta.value = value;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          ta.style.pointerEvents = "none";
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          fallbackRef.current = ta;
          toast.error("Couldn't copy automatically — the value is selected. Press Ctrl/Cmd+C to copy.");
          return;
        }
        setDone(true);
        toast.success("Copied to clipboard");
        setTimeout(() => setDone(false), 1400);
      }}
      aria-label={`${label}: copy to clipboard`}
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {done ? "Copied" : label}
    </button>
  );
}

/** Codes are masked until revealed, so they don't leak on a shared screen. */
export function SecretValue({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="inline-flex items-center gap-2">
      <code className="rounded-md bg-sunken px-2 py-1 text-[13px] font-semibold tracking-wide text-ink">
        {shown ? value : "•".repeat(Math.min(10, Math.max(6, value.length)))}
      </code>
      <button type="button" className="text-muted hover:text-ink" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide code" : "Show code"}>
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
      <CopyButton value={value} />
    </span>
  );
}

/* ───── theme ───── */

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const opts = [
    { v: "light", icon: Sun, label: "Light" },
    { v: "dark", icon: Moon, label: "Dark" },
    { v: "system", icon: Monitor, label: "System" },
  ];
  return (
    <div className="inline-flex rounded-[var(--radius-control)] border border-line bg-sunken p-0.5" role="radiogroup" aria-label="Theme">
      {opts.map(({ v, icon: Icon, label }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={mounted && theme === v}
          aria-label={label}
          onClick={() => setTheme(v)}
          className={cn("grid size-7 place-items-center rounded-[5px] text-muted", mounted && theme === v && "bg-surface text-ink shadow-sm")}
        >
          <Icon className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

/** Picks up the browser timezone for signup. */
export function TimezoneInput() {
  const tz = useSyncExternalStore(noop, () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", () => "UTC");
  return <input type="hidden" name="timezone" value={tz} />;
}

/** Shows a toast once for ?created=1 style flags. */
export function FlashToast({ message }: { message: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (!shown.current) {
      shown.current = true;
      toast.success(message);
    }
  }, [message]);
  return null;
}
