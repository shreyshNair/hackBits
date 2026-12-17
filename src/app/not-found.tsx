import Link from "next/link";
import { ArrowLeft, Compass, LayoutDashboard } from "lucide-react";
import { ButtonLink } from "@/components/ui";

export const metadata = { title: "Page not found" };

/** Global fallback for a URL that doesn't match any route. Renders in the root layout, with no sidebar. */
export default function RootNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[720px] flex-col justify-center px-6 py-16">
      <Link
        href="/"
        className="mb-10 inline-flex w-fit text-[21px] font-extrabold tracking-tight"
        style={{ fontFamily: "var(--font-display)" }}
      >
        hack<span className="text-signal">Bits</span>
      </Link>

      <div className="rounded-[var(--radius-panel)] border border-line bg-surface p-6 sm:p-10">
        <span className="grid size-11 place-items-center rounded-full bg-sunken text-ink-2" aria-hidden>
          <Compass className="size-5" />
        </span>
        <h1 className="t-display mt-5">We couldn&apos;t find that page</h1>
        <p className="mt-3 max-w-[52ch] text-ink-2">
          The address may be mistyped, or the page may have moved. Nothing is wrong on your end.
        </p>
        <p className="mt-2 max-w-[52ch] text-[13.5px] text-muted">
          If a teammate shared this link, ask them to send it again.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <ButtonLink href="/">
            <ArrowLeft className="size-4" aria-hidden /> Back to hackBits
          </ButtonLink>
          <ButtonLink href="/dashboard" variant="secondary">
            <LayoutDashboard className="size-4" aria-hidden /> Go to Dashboard
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}