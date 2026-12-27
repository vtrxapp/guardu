import { ChevronLeft } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { FormError, TextField } from "@/components/form-fields";
import { LinkButton } from "@/components/link-button";
import { requestPasswordReset } from "./actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell title="Forgot your password?" note="Enter your email and we'll send you a link to set a new one.">
      <form action={requestPasswordReset} className="flex flex-col gap-4">
        <FormError>{error}</FormError>
        <TextField tone="white" label="Email" type="email" name="email" required autoComplete="email" />
        <Button type="submit" size="lg" className="mt-1" loadingText="Sending...">
          Send reset link
        </Button>
        <LinkButton href="/login" variant="ghost" icon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}>
          Back to sign in
        </LinkButton>
      </form>
    </AuthShell>
  );
}
