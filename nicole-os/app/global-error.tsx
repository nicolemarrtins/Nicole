"use client";

/** Last resort when the app shell itself fails. Plain HTML, no app styles assumed. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#faf6f0", color: "#3f2b22", padding: "3rem 1.5rem", maxWidth: 520, margin: "0 auto" }}>
        <h1 style={{ fontWeight: 400, fontSize: "1.8rem" }}>Nicole OS couldn&apos;t start.</h1>
        <p style={{ lineHeight: 1.6, color: "#7a6253" }}>Your data is safe. Check your connection and try again.</p>
        <button onClick={reset} style={{ marginTop: 16, minHeight: 44, padding: "0 20px", borderRadius: 999, border: 0, background: "#3f2b22", color: "#faf6f0", fontWeight: 600 }}>Try again</button>
      </body>
    </html>
  );
}
