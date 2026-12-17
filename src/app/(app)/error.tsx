"use client";

import { useEffect } from "react";
import { AlertTriangle, LayoutDashboard, RotateCcw } from "lucide-react";
import { Button, ButtonLink, PageHeader, Panel } from "@/components/ui";

/**
 * Catches unexpected render/runtime errors from pages inside the workspace.
 * It sits below `(app)/layout.tsx`, so the sidebar and team switcher stay usable.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const isDev = process.env.NODE_ENV !== "production";

  return (
    <>
      <PageHeader
        title="Something broke on this page"
        sub="The rest of your workspace is still here. Try loading this page again, or head back to the dashboard."
      />
      <Panel className="max-w-[680px]">
        <div className="flex flex-col gap-6 p-6 sm:p-8" role="alert" aria-live="assertive">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-bad-soft text-bad" aria-hidden>
              <AlertTriangle className="size-5" />
            </span>
            <div className="space-y-2 text-ink-2">
              <p>
                An unexpected error stopped this page from loading. It hasn&apos;t changed your team&apos;s data — the
                other pages in the workspace should still work.
              </p>
              <p className="text-muted">
                If it keeps happening, reload the app. If you were in the middle of saving, check whether the change
                stuck before trying again.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => reset()}>
              <RotateCcw className="size-4" aria-hidden /> Try again
            </Button>
            <ButtonLink href="/dashboard" variant="secondary">
              <LayoutDashboard className="size-4" aria-hidden /> Back to Dashboard
            </ButtonLink>
          </div>

          {isDev && error.message ? (
            <div>
              <p className="text-[12.5px] font-medium text-muted">Development detail</p>
              <pre className="mt-1 max-h-48 overflow-auto rounded-[var(--radius-control)] border border-line bg-sunken p-3 text-[12.5px] whitespace-pre-wrap break-words text-ink-2">
                {error.message}
              </pre>
            </div>
          ) : null}

          {error.digest ? (
            <p className="text-[12px] text-muted">
              Reference: <code className="font-mono text-ink-2">{error.digest}</code>
            </p>
          ) : null}
        </div>
      </Panel>
    </>
  );
}