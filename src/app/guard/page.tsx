import { redirect } from "next/navigation";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { requireProfile } from "@/lib/auth";
import { describeGateLogRow, GATE_LOG_SELECT, type GateLogRow } from "@/lib/gate-log";
import { createClient } from "@/lib/supabase/server";
import { harareDayRangeUtc, harareToday } from "@/lib/time";
import { GateScreen } from "./gate-screen";
import { listHouses } from "./actions";

const LAST_CHECKS_COUNT = 4;

export default async function GuardHome() {
  const { profile } = await requireProfile();

  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  const supabase = await createClient();
  const { start, end } = harareDayRangeUtc(harareToday());
  const [houses, recent] = await Promise.all([
    listHouses(),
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
      <RealtimeRefresh table="entry_log" filter={`guard_id=eq.${profile.id}`} />
      <GateScreen
        houses={houses}
        lastChecks={recent.error ? null : (recent.data as unknown as GateLogRow[]).map(describeGateLogRow)}
      />
    </>
  );
}
