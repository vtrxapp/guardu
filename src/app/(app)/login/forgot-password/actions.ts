"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { resetLinkOrigin } from "@/lib/addresses";
import { createClient } from "@/lib/supabase/server";
import { withToast } from "@/lib/toast-redirect";

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();

  if (!email) {
    redirect("/login/forgot-password?error=Enter your email address.");
  }

  const host = (await headers()).get("host");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${resetLinkOrigin(host)}/auth/confirm`,
  });

  // Always the same message whether or not that email has an account, and
  // whether or not the send itself failed - some Supabase error responses
  // only happen for an email that's actually registered, so branching the
  // visible message on `error` would let a caller tell which emails exist.
  // A real send failure is only logged server-side instead.
  if (error) {
    console.error("resetPasswordForEmail failed", error);
  }

  redirect(
    withToast(
      "/login",
      "success",
      "If that email has an account, a reset link is on its way.",
    ),
  );
}
