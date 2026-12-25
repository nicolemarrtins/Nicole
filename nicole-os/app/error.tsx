"use client";

import Link from "next/link";
import { useEffect } from "react";

/** A page failed to load. Says plainly that nothing stored was lost, and offers a retry. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="pt-10" role="alert">
      <p className="label">Something went wrong</p>
      <h1 className="mt-2 font-serif text-[1.9rem] leading-tight text-choc">This page didn&apos;t load.</h1>
      <p className="mt-3 leading-relaxed text-cocoa">
        Your data is safe — nothing you saved has been lost. This is usually a connection problem and a retry fixes it.
        {error.digest && <span className="mt-2 block text-[0.8rem]">Reference: {error.digest}</span>}
      </p>
      <div className="mt-6 flex gap-2">
        <button className="btn btn-primary" onClick={reset}>Try again</button>
        <Link href="/" className="btn btn-quiet">Home</Link>
      </div>
    </main>
  );
}
