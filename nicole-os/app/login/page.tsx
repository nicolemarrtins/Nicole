import { redirect } from "next/navigation";
import { supabaseConfigured } from "@/lib/supabase";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!supabaseConfigured()) redirect("/"); // DEV MODE has no sign-in
  const { error } = await searchParams;
  return (
    <main className="flex min-h-[80dvh] flex-col justify-center">
      <p className="label">Nicole OS</p>
      <h1 className="mt-2 font-serif text-[2.6rem] font-light leading-[1.05] text-choc">
        One place that <em className="italic text-rose-deep">remembers</em> your life.
      </h1>
      <LoginForm initialError={error === "link" ? "That link has expired. Send a new one." : null} />
    </main>
  );
}
