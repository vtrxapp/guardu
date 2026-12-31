import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SWITCHED_OFF_MESSAGE } from "@/lib/auth-messages";

// Where someone still signed in lands once a manager has switched their
// account off. Signing out has to happen here, because a page can't clear
// cookies; without it the sign-in page would send them straight back.
export async function GET(request: NextRequest) {
  const { origin } = new URL(request.url);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const { data: profile, error } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
    // Anyone whose account works is only here by following a link.
    if (profile || error) return NextResponse.redirect(`${origin}/`);
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(SWITCHED_OFF_MESSAGE)}`);
}
