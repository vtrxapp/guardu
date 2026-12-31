import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { KeyRound, LogOut, Settings } from "lucide-react";
import { signOut } from "@/app/(app)/login/actions";
import { Avatar } from "@/components/avatar";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { LogoMarkBadge } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireProfile } from "@/lib/auth";
import { getTodayShift } from "@/lib/shifts";
import { formatHarareClockTime, harareGreeting } from "@/lib/time";
import { GuardNav } from "./guard-nav";

const roundButton =
  "flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card text-navy transition-transform duration-100 active:scale-95";

// Shared chrome for every /guard page. It stays mounted while the guard
// moves between tabs, so only the content below it changes.
export default async function GuardLayout({ children }: { children: ReactNode }) {
  const { profile, estateName } = await requireProfile();
  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  const today = await getTodayShift(profile.id);
  const onDutySince = today.ok ? today.shift?.onDutySince : null;
  const duty = !today.ok
    ? "Couldn't load your shift"
    : onDutySince
      ? `On duty since ${formatHarareClockTime(onDutySince)}`
      : null;

  return (
    <main className="flex flex-1 flex-col gap-3 bg-bg px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-navy split:gap-4 split:px-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-3 split:flex-nowrap">
        <LogoMarkBadge />

        <div className="order-last w-full split:order-none split:w-auto">
          <GuardNav />
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-3 split:justify-end split:text-right">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold leading-tight">
              <span className="hidden min-[480px]:inline">{harareGreeting()}, </span>
              {profile.full_name}
            </p>
            <p className="truncate text-sm text-navy/65">
              {/* Duty first: on a narrow screen it's the estate's name that can go. */}
              {duty ? `${duty} · ` : ""}
              {estateName}
            </p>
          </div>
          {profile.avatar_url ? <Avatar src={profile.avatar_url} size={44} fallback={null} /> : null}
        </div>

        <div className="flex shrink-0 gap-2">
          <ThemeToggle className={`${roundButton} max-[479px]:hidden`} />
          <Link href="/settings" aria-label="Settings" className={roundButton}>
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
          <ConfirmDialog
            triggerLabel="Sign out"
            triggerIcon={<LogOut className="h-5 w-5" aria-hidden="true" />}
            triggerClassName={roundButton}
            hideTriggerLabel
            title="Sign out of Vaultex?"
            description="You'll need to sign in again to continue."
            confirmLabel="Sign out"
            confirmVariant="danger"
            onConfirm={signOut}
          />
        </div>
      </header>

      {profile.must_change_password ? (
        <Link
          href="/settings"
          className="flex items-center gap-2 rounded-[20px] bg-accent/40 px-4 py-3 text-sm font-medium text-navy"
        >
          <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            You&apos;re still signing in with the temporary password your manager gave you.{" "}
            <span className="font-semibold underline">Change it in Settings</span>.
          </span>
        </Link>
      ) : null}

      {children}
    </main>
  );
}
