"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CoinIcon, GridIcon, HomeIcon, ListIcon, SparkIcon } from "./Icons";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/tasks", label: "Tasks", Icon: ListIcon },
  { href: "/money", label: "Money", Icon: CoinIcon },
  { href: "/areas", label: "Areas", Icon: GridIcon },
  { href: "/ai", label: "AI", Icon: SparkIcon },
];

export function BottomNav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  const active = (href: string) =>
    href === "/" ? path === "/" : path.startsWith(href) || (href === "/areas" && path.startsWith("/projects"));

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t hairline bg-ivory/92 backdrop-blur-md"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="mx-auto flex h-[var(--nav-h)] max-w-2xl items-stretch justify-around px-2">
        {TABS.map(({ href, label, Icon }) => {
          const on = active(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[0.68rem] font-semibold tracking-wide transition-colors ${
                  on ? "text-choc" : "text-cocoa/70"
                }`}
              >
                <Icon className={`h-6 w-6 ${on ? "stroke-[1.8]" : ""}`} />
                <span>{label}</span>
                <span className={`mt-0.5 h-[3px] w-[3px] rounded-full ${on ? "bg-rose" : "bg-transparent"}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
