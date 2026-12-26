import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { FormError, PasswordField } from "@/components/form-fields";
import { setNewPassword } from "./actions";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?error=${encodeURIComponent("That reset link is invalid or has expired. Please request a new one.")}`,
    );
  }

  return (
    <AuthShell title="Set a new password" note={<>For {user.email}.</>}>
      <form action={setNewPassword} className="flex flex-col gap-4">
        <FormError>{error}</FormError>
        <PasswordField
          tone="white"
          label="New password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <PasswordField
          tone="white"
          label="Confirm new password"
          name="confirm_password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <Button type="submit" size="lg" className="mt-1" loadingText="Updating...">
          Update password
        </Button>
      </form>
    </AuthShell>
  );
}
