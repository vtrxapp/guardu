import Link from "next/link";
import { KeyRound, LogOut, Settings } from "lucide-react";
import { signOut } from "@/app/(app)/login/actions";
import { Avatar } from "@/components/avatar";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { harareDayRangeUtc } from "@/lib/time";
import { firstName, initials, upcomingVisit } from "@/lib/visitors";
import { loadVisitors } from "../load-visitors";
import { GateApprovalList, type GateApprovalRow } from "./gate-approval-list";
import { HomeVisitors } from "./home-visitors";
import { NextVisitor } from "./next-visitor";

const MAX_INVITE_AGAIN = 8;

const roundButton =
  "flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-transform duration-100 active:scale-95";

type Suggestion = { key: string; name: string; href: string };

export default async function ResidentHome() {
  const { profile, estateName } = await requireProfile();
  const supabase = await createClient();
  const visitors = await loadVisitors(profile.id);
  const { start: todayStart, end: todayEnd } = harareDayRangeUtc(visitors.now.today);

  const [{ data: house }, { data: saved }, { data: approvals }] = await Promise.all([
    profile.house_id
      ? supabase.from("houses").select("label").eq("id", profile.house_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("saved_visitors").select("id, full_name").eq("resident_id", profile.id).order("full_name"),
    // Visits the resident answered by phone rather than with a code. These
    // have no pass of their own, so they're fetched and shown separately.
    // Only today's: a resident doesn't need to see these piling up forever.
    supabase
      .from("entry_log")
      .select("id, visitor_name, result, reason, time_in, guard:profiles!entry_log_guard_id_fkey(full_name, avatar_url)")
      .eq("approved_by", profile.id)
      .is("pass_id", null)
      .gte("time_in", todayStart)
      .lt("time_in", todayEnd)
      .order("time_in", { ascending: false })
      .limit(6),
  ]);

  // People they chose to remember come first, then whoever they last invited.
  const suggestions = new Map<string, Suggestion>();
  for (const v of saved ?? []) {
    suggestions.set(v.full_name.trim().toLowerCase(), {
      key: v.id,
      name: v.full_name,
      href: `/resident/new?saved=${v.id}`,
    });
  }
  for (const p of visitors.passes) {
    const key = p.visitor_name.trim().toLowerCase();
    if (!suggestions.has(key)) {
      suggestions.set(key, { key: p.id, name: p.visitor_name, href: `/resident/new?pass=${p.id}` });
    }
  }
  const inviteAgain = [...suggestions.values()].slice(0, MAX_INVITE_AGAIN);

  const next = visitors.groups.expected.find((p) => p.pass_kind === "entry" && upcomingVisit(p, visitors.now));
  const houseLabel = house?.label ?? "";

  return (
    <div className="flex flex-1 flex-col bg-panel lg:grid lg:grid-cols-[minmax(22rem,28rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5 px-5 pt-5 pb-5 text-white lg:sticky lg:top-0 lg:h-dvh lg:px-8 lg:pt-8">
        <header className="flex items-center gap-3">
          <Avatar
            src={profile.avatar_url}
            size={48}
            className="!bg-white/10"
            fallback={
              <span className="text-base font-semibold" aria-hidden="true">
                {initials(profile.full_name)}
              </span>
            }
          />
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 text-xl leading-tight font-semibold">{profile.full_name}</h1>
            <p className="line-clamp-2 text-[15px] leading-snug text-white/70">
              {houseLabel ? `${houseLabel}, ` : ""}
              {estateName}
            </p>
          </div>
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
        </header>

        {profile.must_change_password ? (
          <Link href="/settings" className="flex items-start gap-3 rounded-[20px] bg-white/10 px-4 py-3 text-[15px]">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <span>
              You&apos;re still using the temporary password your manager gave you.{" "}
              <span className="font-semibold text-accent">Change it in Settings</span>
            </span>
          </Link>
        ) : null}

        <NextVisitor
          pass={next ?? null}
          now={visitors.now}
          estateName={estateName}
          houseLabel={houseLabel}
          residentName={profile.full_name}
        />
      </div>

      <div className="flex flex-1 flex-col gap-6 rounded-t-[32px] bg-bg px-5 pt-6 pb-32 text-navy lg:rounded-t-none lg:rounded-l-[32px] lg:px-10 lg:pt-10">
        <GateApprovalList approvals={(approvals ?? []) as unknown as GateApprovalRow[]} />

        {inviteAgain.length > 0 ? (
          <section>
            <h2 className="mb-3 text-[17px] font-semibold">Invite again</h2>
            <ul className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0">
              {inviteAgain.map((person) => (
                <li key={person.key}>
                  <Link
                    href={person.href}
                    aria-label={`Invite ${person.name} again`}
                    className="flex w-[80px] flex-col items-center gap-1.5 text-[15px] font-medium transition-transform duration-100 active:scale-95"
                  >
                    <Avatar
                      size={56}
                      className="!bg-card"
                      fallback={
                        <span className="text-[17px] font-semibold" aria-hidden="true">
                          {initials(person.name)}
                        </span>
                      }
                    />
                    <span className="max-w-full truncate">{firstName(person.name)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <HomeVisitors rows={visitors.rows} />
      </div>
    </div>
  );
}
