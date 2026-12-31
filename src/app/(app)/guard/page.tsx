import { redirect } from "next/navigation";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { TimedRefresh } from "@/components/timed-refresh";
import { requireProfile } from "@/lib/auth";
import { describeGateLogRow, GATE_LOG_SELECT, type GateLogRow } from "@/lib/gate-log";
import { createClient } from "@/lib/supabase/server";
import { loadInside } from "@/lib/log-query";
import { harareDayRangeUtc, harareNowTime, harareToday } from "@/lib/time";
import { minutesOverdue } from "@/lib/visit-times";
import { GateScreen } from "./gate-screen";
import { listHouses } from "./actions";

const LAST_CHECKS_COUNT = 4;

export default async function GuardHome() {
  const { profile } = await requireProfile();

  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  const supabase = await createClient();
  const now = { today: harareToday(), time: harareNowTime() };
  const { start, end } = harareDayRangeUtc(now.today);
  const [houses, inside, recent] = await Promise.all([
    listHouses(),
    // Checking codes matters more than this count, so it never stops the page.
    loadInside(profile.estate_id).catch((error) => {
      console.error("inside query failed", error);
      return [];
    }),
    supabase
      .from("entry_log")
      .select(GATE_LOG_SELECT)
      .eq("estate_id", profile.estate_id)
      .eq("guard_id", profile.id)
      .gte("time_in", start)
      .lt("time_in", end)
      .order("time_in", { ascending: false })
      .limit(LAST_CHECKS_COUNT),
  ]);
  if (recent.error) {
    console.error("last checks query failed", recent.error);
  }

  return (
    <>
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      <TimedRefresh />
      <GateScreen
        houses={houses}
        overdue={inside.filter((row) => minutesOverdue(row, now) > 0).length}
        lastChecks={recent.error ? null : (recent.data as unknown as GateLogRow[]).map(describeGateLogRow)}
      />
    </>
  );
}
