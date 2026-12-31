import type { Metadata } from "next";
import { SIGN_IN_URL, SITE_URL } from "@/lib/addresses";
import { Demo } from "./demo";

export const metadata: Metadata = {
  title: "Try the Vaultex demo",
  description: "Make a visitor code as a resident, then check it as the guard. Nothing to install, nobody to sign in as.",
  alternates: { canonical: `${SITE_URL}/demo` },
};

export default function DemoPage() {
  return <Demo signInUrl={SIGN_IN_URL} />;
}
