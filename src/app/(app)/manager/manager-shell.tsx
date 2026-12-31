import type { ReactNode } from "react";
import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { signOut } from "@/app/(app)/login/actions";
import { Avatar } from "@/components/avatar";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { LogoBadge } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withTimeout } from "@/lib/timeout";
import { initials } from "@/lib/visitors";
import { ManagerMenu, ManagerNav } from "./manager-nav";

const HOUSE_COUNT_WAIT_MS = 3_000;

// The frame around everything a manager does: the sidebar on a computer,
// the same thing behind a menu button on a tablet or phone. Settings uses
// it too, so opening Settings doesn't feel like leaving.
export async function ManagerShell({ children }: { children: ReactNode }) {
  const { profile, estateName } = await requireProfile();
  const supabase = await createClient();
  // Only a detail under the estate's name, so no page waits long for it.
  const houses = await withTimeout(
    supabase.from("houses").select("id", { count: "exact", head: true }).eq("estate_id", profile.estate_id),
    HOUSE_COUNT_WAIT_MS,
  ).then(
    ({ count }) => count,
    () => null,
  );

  const sidebar = (
    <div className="flex flex-1 flex-col gap-3.5 px-4 py-6">
      <div className="flex flex-col gap-4 px-3 pb-1.5">
        <LogoBadge className="h-[21px]" still />
        <div className="text-[15px] leading-snug">
          <p className="font-semibold">{estateName}</p>
          {houses === null ? null : (
            <p className="text-navy/65">
              {houses} {houses === 1 ? "house" : "houses"}
            </p>
          )}
        </div>
      </div>
      <ManagerNav />
      <div className="flex items-center gap-1 pt-1 pl-3">
        <Avatar
          src={profile.avatar_url}
          size={36}
          className="!bg-solid text-[13px] font-semibold text-white"
          fallback={<span aria-hidden="true">{initials(profile.full_name)}</span>}
        />
        <p className="line-clamp-2 ml-1.5 min-w-0 flex-1 text-[15px] leading-tight font-semibold">{profile.full_name}</p>
        <ThemeToggle className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-navy/7" />
        <ConfirmDialog
          triggerLabel="Sign out"
          triggerIcon={<LogOut className="h-[19px] w-[19px]" aria-hidden="true" />}
          triggerClassName="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-navy/7"
          hideTriggerLabel
          title="Sign out of Vaultex?"
          description="You'll need to sign in again to continue."
          confirmLabel="Sign out"
          onConfirm={signOut}
        />
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 flex-col bg-bg text-navy lg:flex-row">
      <aside className="no-scrollbar sticky top-0 hidden h-dvh w-62 shrink-0 overflow-y-auto lg:flex">{sidebar}</aside>

      <header className="flex items-center gap-3 px-4 py-3 lg:hidden">
        <ManagerMenu>{sidebar}</ManagerMenu>
        <LogoBadge className="h-[21px]" still />
        <p className="min-w-0 flex-1 truncate text-right text-[15px] text-navy/65">{estateName}</p>
      </header>

      <main className="@container flex min-w-0 flex-1 flex-col gap-4 rounded-t-[28px] bg-paper px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-7 lg:rounded-none lg:pt-6">
        {profile.must_change_password ? (
          <Link
            href="/settings"
            className="flex items-center gap-2 rounded-[20px] bg-accent/40 px-4 py-3 text-[15px] font-medium"
          >
            <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You&apos;re still signing in with a temporary password.{" "}
              <span className="font-semibold underline">Change it in Settings</span>.
            </span>
          </Link>
        ) : null}
        {children}
      </main>
    </div>
  );
}
