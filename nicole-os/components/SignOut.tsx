"use client";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

export function SignOut() {
  return (
    <button
      className="btn btn-quiet mt-8 w-full"
      onClick={async () => {
        await supabaseBrowser().auth.signOut();
        window.location.href = "/login";
      }}
    >
      Sign out
    </button>
  );
}
