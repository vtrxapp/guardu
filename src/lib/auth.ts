import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { withTimeout } from "@/lib/timeout";

type Profile = {
  id: string;
  estate_id: string;
  house_id: string | null;
  role: "resident" | "guard" | "manager";
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  must_change_password: boolean;
};

// Call this at the top of a page (or layout) that requires someone to be
// logged in. Sends them to /login if they are not, and returns their
// profile (role, estate, house) plus the signed-in email. Wrapped in
// cache() so a layout and its page can both call it without doubling the
// database round trips: React dedupes repeat calls within one request.
export const requireProfile = cache(async function requireProfile() {
  const supabase = await createClient();
  const { data: { user } } = await withTimeout(supabase.auth.getUser());

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await withTimeout(
    supabase
      .from("profiles")
      .select("id, estate_id, house_id, role, full_name, phone, avatar_url, must_change_password")
      .eq("id", user.id)
      .maybeSingle(),
  );

  if (error) {
    throw new Error(`Could not load the profile: ${error.message}`);
  }
  // Signed in, but the database doesn't recognise them: a manager switched
  // their account off. That address signs them out and says so.
  if (!profile) {
    redirect("/auth/switched-off");
  }

  const { data: estate } = await withTimeout(
    supabase.from("estates").select("name").eq("id", profile.estate_id).single(),
  );

  return {
    email: user.email ?? "",
    profile: profile as Profile,
    estateName: estate?.name ?? "",
  };
});
