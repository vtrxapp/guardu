import type { Metadata } from "next";
import { Demo } from "./demo";

export const metadata: Metadata = {
  title: "Try the Vaultex demo",
  description: "Make a visitor code as a resident, then check it as the guard. Nothing to install, nobody to sign in as.",
};

export default function DemoPage() {
  return <Demo />;
}
