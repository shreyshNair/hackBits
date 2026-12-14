import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(440px,520px)]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-paper lg:flex dark:bg-surface">
        <Link href="/" className="text-[22px] font-extrabold" style={{ fontFamily: "var(--font-display)" }}>
          hack<span className="text-[#8EA0FF]">Bits</span>
        </Link>
        <AuthArt />
        <p className="max-w-[46ch] text-[15px] text-paper/70 dark:text-ink-2">
          One place for every hackathon your team is chasing — who&apos;s registered, what&apos;s due, and what you&apos;re building.
        </p>
      </section>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[380px]">{children}</div>
      </main>
    </div>
  );
}

/** A miniature of the product's core idea: a roster filling up against a countdown. */
function AuthArt() {
  const rows = [
    { name: "Global AI Sprint", left: "2d 6h", fill: [1, 1, 0] },
    { name: "Campus Build Week", left: "5d 1h", fill: [1, 0.5, 0] },
    { name: "Climate Hack 26", left: "11d", fill: [1, 1, 1] },
  ];
  return (
    <div className="flex max-w-[440px] flex-col gap-5">
      {rows.map((r) => (
        <div key={r.name}>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[15px] font-semibold">{r.name}</span>
            <span className="t-count text-[28px] text-[#8EA0FF]">{r.left}</span>
          </div>
          <div className="flex gap-1.5">
            {r.fill.map((f, i) => (
              <div
                key={i}
                className="h-2 flex-1 rounded-full"
                style={{
                  background:
                    f === 1 ? "#3CC48E" : f === 0.5 ? "repeating-linear-gradient(135deg,#8EA0FF 0 3px,transparent 3px 6px)" : "rgba(255,255,255,.14)",
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
