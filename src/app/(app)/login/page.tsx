import Link from "next/link";
import { cookies } from "next/headers";
import { signIn } from "./actions";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { FormError, PasswordField, SelectField, TextField } from "@/components/form-fields";
import { LinkButton } from "@/components/link-button";
import { createClient } from "@/lib/supabase/server";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  // The isolation-test fixture (see tests/rls.test.ts and supabase/seed.sql)
  // is a real estate row so the RLS test can sign in to it, but it should
  // never show up as a choice for an actual person signing in.
  const ISOLATION_TEST_ESTATE_ID = "99999999-1111-1111-1111-111111111111";

  const supabase = await createClient();
  const { data: estates } = await supabase.from("estates").select("id, name").order("name");
  const estateList = (estates ?? []).filter((e) => e.id !== ISOLATION_TEST_ESTATE_ID);

  const cookieStore = await cookies();
  const rememberedEstateId = cookieStore.get("selected_estate")?.value;
  const defaultEstateId = estateList.some((e) => e.id === rememberedEstateId)
    ? rememberedEstateId
    : (estateList[0]?.id ?? "");

  return (
    <AuthShell title="Sign in" note="For residents, guards and estate managers.">
      <form action={signIn} className="flex flex-col gap-4">
        <FormError>{error}</FormError>
        {estateList.length > 0 ? (
          <SelectField tone="white" label="Estate" name="estate_id" required defaultValue={defaultEstateId}>
            {estateList.map((estate) => (
              <option key={estate.id} value={estate.id}>
                {estate.name}
              </option>
            ))}
          </SelectField>
        ) : null}
        <TextField tone="white" label="Email" type="email" name="email" required autoComplete="email" />
        <PasswordField tone="white" label="Password" name="password" required autoComplete="current-password" />
        <Link
          href="/login/forgot-password"
          className="-my-2.5 self-end py-2.5 text-[15px] font-semibold text-success hover:underline"
        >
          Forgot password?
        </Link>
        <Button
          type="submit"
          size="lg"
          className="mt-1"
          loadingMessages={["Signing in...", "Checking your details...", "Almost there..."]}
        >
          Sign in
        </Button>
        <LinkButton href="/demo" variant="outline" size="lg">
          Try the demo
        </LinkButton>
      </form>
    </AuthShell>
  );
}
