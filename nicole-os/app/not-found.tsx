import Link from "next/link";
export default function NotFound() {
  return (
    <main className="pt-16">
      <h1 className="font-serif text-3xl text-choc">Not here.</h1>
      <Link href="/" className="mt-4 inline-block text-cocoa underline">Back home</Link>
    </main>
  );
}
