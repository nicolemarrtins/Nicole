import Link from "next/link";

export default function NotFound() {
  return (
    <main className="pt-14">
      <p className="label">Not found</p>
      <h1 className="mt-2 font-serif text-[2rem] leading-tight text-choc">This page isn&apos;t here.</h1>
      <p className="mt-3 leading-relaxed text-cocoa">It may have been deleted, or the link is out of date. Nothing else is affected.</p>
      <nav aria-label="Where to go" className="mt-6 grid grid-cols-2 gap-2 text-sm">
        {[["/", "Home"], ["/tasks", "Tasks"], ["/areas", "Areas & projects"], ["/ai", "Ask Nicole OS"]].map(([href, label]) => (
          <Link key={href} href={href} className="rounded-xl bg-cream/80 px-4 py-3 font-semibold text-choc">{label}</Link>
        ))}
      </nav>
    </main>
  );
}
