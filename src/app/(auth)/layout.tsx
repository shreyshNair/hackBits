import Link from "next/link";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(440px,520px)]">
      <section className="hb-stage relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <Link href="/" aria-label="hackBits home">
          <Logo className="text-white" mark="text-white" />
        </Link>
        <AuthArt />
        <p className="relative z-10 max-w-[46ch] text-[15px] text-white/70">
          One place for every hackathon your team is chasing: who&apos;s registered, what&apos;s due, and what you&apos;re building.
        </p>
        <svg viewBox="0 0 800 300" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] w-full" aria-hidden>
          <defs>
            <linearGradient id="auth-dune" x1="0" y1="0" x2="0.1" y2="1">
              <stop offset="0" stopColor="#2b2b2b" />
              <stop offset="0.5" stopColor="#080808" />
              <stop offset="1" stopColor="#050505" />
            </linearGradient>
          </defs>
          <path d="M0 140 C 160 80 300 70 440 120 C 580 170 700 110 800 90 L800 300 L0 300Z" fill="url(#auth-dune)" />
        </svg>
      </section>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[380px] animate-[hb-intro_.9s_cubic-bezier(.22,1,.36,1)_both]">{children}</div>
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
    <div className="relative z-10 flex max-w-[440px] flex-col gap-5 rounded-[24px] bg-[#0a0a0a]/85 p-6 ring-1 ring-white/10 backdrop-blur-xl">
      {rows.map((r) => (
        <div key={r.name}>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[15px]">{r.name}</span>
            <span className="t-count text-[28px] font-light text-[#ff9a4a]">{r.left}</span>
          </div>
          <div className="flex gap-1.5">
            {r.fill.map((f, i) => (
              <div
                key={i}
                className="h-2 flex-1 rounded-full"
                style={{
                  background:
                    f === 1
                      ? "linear-gradient(90deg,#ff7a24,#ffb36b)"
                      : f === 0.5
                        ? "repeating-linear-gradient(135deg,#ff7a24 0 3px,transparent 3px 6px)"
                        : "rgba(255,255,255,.12)",
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
