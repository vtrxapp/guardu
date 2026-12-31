import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { requireProfile } from "@/lib/auth";
import { ResidentNav } from "./resident-nav";

// The two pages a resident moves between, with the bar along the bottom
// that stays put while they do. Inviting someone and looking at a single
// pass are one-thing-at-a-time screens, so they sit outside this.
export default async function ResidentMainLayout({ children }: { children: ReactNode }) {
  const { profile } = await requireProfile();
  if (profile.role !== "resident") {
    redirect(`/${profile.role}`);
  }

  return (
    <main className="flex flex-1 flex-col bg-bg text-navy">
      {/* Only their own visitors' visits: the database sends nobody else's. */}
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      {children}
      <ResidentNav />
    </main>
  );
}
