import Link from "next/link";

export function Section({
  title, count, href, tone, children,
}: {
  title: string;
  count?: number;
  href?: string;
  tone?: "rose" | "sage" | "gold" | "lavender";
  children: React.ReactNode;
}) {
  const dot = { rose: "bg-rose", sage: "bg-sage", gold: "bg-gold", lavender: "bg-lavender" }[tone ?? "gold"];
  return (
    <section className="animate-rise mt-9">
      <div className="flex items-baseline gap-2 border-b hairline pb-2">
        <span className={`h-1.5 w-1.5 translate-y-[-2px] rounded-full ${dot}`} />
        <h2 className="label">{title}</h2>
        {count !== undefined && count > 0 && <span className="text-xs text-cocoa">{count}</span>}
        {href && (
          <Link href={href} className="ml-auto text-xs font-semibold text-cocoa hover:text-choc">
            See all
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="pt-4">
      {eyebrow && <p className="label">{eyebrow}</p>}
      <h1 className="mt-1 font-serif text-[2.1rem] font-normal leading-tight tracking-[-0.01em] text-choc">{title}</h1>
      {children}
    </header>
  );
}

export function DevBadge({ mode }: { mode: "supabase" | "local" }) {
  if (mode !== "local") return null;
  return (
    <Link href="/settings" className="chip bg-gold-wash text-gold-deep" title="Data is stored in a local file. See Settings.">
      DEV MODE
    </Link>
  );
}
