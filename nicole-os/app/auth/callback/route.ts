import { NextResponse } from "next/server";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase";

// Magic-link landing: exchange the one-time code for a session cookie.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (supabaseConfigured() && code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?error=link", url.origin));
  }
  return NextResponse.redirect(new URL("/", url.origin));
}
