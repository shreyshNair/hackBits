/**
 * Shared route skeleton. Mirrors the workspace page shape: header block, a strip
 * of three summary cards, then the main panel.
 *
 * Used by leaf routes (dashboard, calendar, tasks) via their own loading.tsx.
 * It is deliberately NOT placed at the (app) group level: a loading boundary
 * there puts a Suspense boundary above the hackathon routes, which makes
 * `notFound()` run after the shell has flushed and turns a cross-team 404 into
 * a 200. See node_modules/next/dist/docs/app/api-reference/functions/not-found.md.
 */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>

      {/* page header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="h-8 w-64 max-w-full animate-pulse rounded bg-sunken" />
          <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-sunken" />
        </div>
        <div className="h-9 w-32 animate-pulse rounded-[var(--radius-control)] bg-sunken" />
      </div>

      {/* countdown strip */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-[var(--radius-panel)] border border-line bg-surface p-4">
            <div className="h-3.5 w-24 animate-pulse rounded bg-sunken" />
            <div className="mt-3 h-7 w-20 animate-pulse rounded bg-sunken" />
            <div className="mt-3 h-3 w-32 max-w-full animate-pulse rounded bg-sunken" />
          </div>
        ))}
      </div>

      {/* main panel */}
      <div className="rounded-[var(--radius-panel)] border border-line bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="h-4 w-36 animate-pulse rounded bg-sunken" />
          <div className="h-7 w-20 animate-pulse rounded-[var(--radius-control)] bg-sunken" />
        </div>
        <div className="space-y-4 p-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="size-8 shrink-0 animate-pulse rounded-full bg-sunken" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-3/5 max-w-[320px] animate-pulse rounded bg-sunken" />
                <div className="h-2.5 w-2/5 max-w-[220px] animate-pulse rounded bg-sunken" />
              </div>
              <div className="h-6 w-16 shrink-0 animate-pulse rounded-full bg-sunken" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}