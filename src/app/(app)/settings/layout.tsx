import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/app/(app)/manager/page-header";
import { ManagerShell } from "@/app/(app)/manager/manager-shell";
import { requireProfile } from "@/lib/auth";

// One settings page for all three roles, in whichever surroundings each of
// them came from: a manager keeps the sidebar, a resident or a guard gets
// a way back to where they were.
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const { profile } = await requireProfile();

  if (profile.role === "manager") {
    return (
      <ManagerShell>
        <PageHeader title="Settings" />
        <div className="max-w-4xl">{children}</div>
      </ManagerShell>
    );
  }

  return (
    <main className="flex flex-1 flex-col bg-bg px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] text-navy">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
        <header className="flex items-center gap-3">
          <Link
            href={`/${profile.role}`}
            aria-label="Back"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white transition-transform duration-100 active:scale-95"
          >
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </Link>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Settings</h1>
        </header>
        {children}
      </div>
    </main>
  );
}
