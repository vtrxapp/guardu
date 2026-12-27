import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { requireProfile } from "@/lib/auth";
import { ManagerShell } from "./manager-shell";

// Shared by every /manager/* page. It stays mounted while the manager moves
// between pages, so only the content beside the sidebar changes.
export default async function ManagerLayout({ children }: { children: ReactNode }) {
  const { profile } = await requireProfile();
  if (profile.role !== "manager") {
    redirect(`/${profile.role}`);
  }

  return <ManagerShell>{children}</ManagerShell>;
}
