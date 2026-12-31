import { RealtimeRefresh } from "@/components/realtime-refresh";
import { TimedRefresh } from "@/components/timed-refresh";
import { requireProfile } from "@/lib/auth";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { addDays, harareIso, harareNowTime, harareToday } from "@/lib/time";
import { describeDays, nextVisitDate, relativeDay, timeRange, type VisitorPass } from "@/lib/visitors";
import { PageHeader } from "../../page-header";
import { LogTabs } from "../log-tabs";
import { ExpectedList, type ExpectedVisit } from "./expected-list";

type Invitation = Pick<
  VisitorPass,
  | "id"
  | "visitor_name"
  | "visitor_phone"
  | "vehicle_plate"
  | "pass_type"
  | "valid_from"
  | "valid_until"
  | "arrival_time_start"
  | "arrival_time_end"
  | "recurring_days"
> & {
  house: { label: string } | null;
  resident: { full_name: string } | null;
  visits: { time_in: string; exit_confirmed_at: string | null }[];
};

const SELECT =
  "id, visitor_name, visitor_phone, vehicle_plate, pass_type, valid_from, valid_until, arrival_time_start, arrival_time_end, recurring_days, house:houses(label), resident:profiles!visitor_passes_resident_id_fkey(full_name), visits:entry_log!entry_log_pass_id_fkey(time_in, exit_confirmed_at)";

// Everyone residents have invited who hasn't come yet, soonest first. The
// codes themselves are between the resident, the visitor and the gate.
export default async function ExpectedPage() {
  const { profile } = await requireProfile();
  const supabase = await createClient();
  const now = { today: harareToday(), time: harareNowTime() };

  const invitations = await fetchAll<Invitation>((from, to) =>
    supabase
      .from("visitor_passes")
      .select(SELECT, { count: "exact" })
      .eq("estate_id", profile.estate_id)
      .eq("pass_kind", "entry")
      .eq("status", "active")
      // Someone due late last night can still come in just after midnight.
      .gte("valid_until", addDays(now.today, -1))
      .eq("visits.result", "allowed")
      .order("time_in", { referencedTable: "visits", ascending: false })
      .limit(1, { referencedTable: "visits" })
      .order("id")
      .range(from, to)
      .overrideTypes<Invitation[], { merge: false }>(),
  );

  const visits = invitations
    .flatMap((pass): (ExpectedVisit & { sort: string })[] => {
      const latest = pass.visits[0];
      // Repeat visitors who are inside, or have been today, are due another day.
      const beenToday = !!latest && (!latest.exit_confirmed_at || harareIso(latest.time_in).startsWith(now.today));
      const day = nextVisitDate(pass, now, beenToday);
      if (!day) return [];
      return [
        {
          id: pass.id,
          name: pass.visitor_name,
          phone: pass.visitor_phone,
          plate: pass.vehicle_plate,
          house: pass.house?.label ?? "No house",
          resident: pass.resident?.full_name ?? "Unknown resident",
          day: relativeDay(day, now.today),
          times: timeRange(pass),
          repeats: pass.pass_type === "recurring" ? `${describeDays(pass.recurring_days)}, until ${relativeDay(pass.valid_until, now.today)}` : null,
          sort: `${day} ${pass.arrival_time_start}`,
        },
      ];
    })
    .sort((a, b) => a.sort.localeCompare(b.sort) || a.name.localeCompare(b.name));

  return (
    <>
      {/* Arrivals show at once. New and changed invitations show within a minute. */}
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      <TimedRefresh />
      <PageHeader title="Visitor log" note="Everyone residents have invited, soonest first.">
        <LogTabs />
      </PageHeader>
      <ExpectedList visits={visits} />
    </>
  );
}
