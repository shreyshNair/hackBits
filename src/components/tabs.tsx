"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function Tabs({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  const activeRef = useRef<HTMLAnchorElement>(null);

  // Keep the active tab visible when the strip overflows (e.g. 375px screens).
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);

  return (
    <div className="relative -mx-1 overflow-x-auto overflow-y-hidden border-b border-line">
      <nav className="flex min-w-max gap-1 px-1" aria-label="Sections">
        {items.map((t, i) => {
          const active = i === 0 ? path === t.href : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              ref={active ? activeRef : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "border-b-2 border-transparent px-3 py-2.5 text-[14px] text-muted transition-colors hover:text-ink",
                active && "border-signal font-semibold text-ink",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
