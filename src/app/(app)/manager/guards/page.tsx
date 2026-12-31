import { requireProfile } from "@/lib/auth";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { harareToday } from "@/lib/time";
import { moment } from "@/lib/visitors";
import { Guards } from "./guards";

export default async function GuardsPage() {
  const { profile } = await requireProfile();
  const supabase = await createClient();

  const [guards, openShifts] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, avatar_url, deactivated_at", { count: "exact" })
        .eq("estate_id", profile.estate_id)
        .eq("role", "guard")
        .order("full_name")
        .order("id")
        .range(from, to),
    ),
    supabase.from("shifts").select("guard_id, started_at").eq("estate_id", profile.estate_id).is("ended_at", null),
  ]);
  if (openShifts.error) throw new Error(`Could not load guards: ${openShifts.error.message}`);

  const today = harareToday();
  const onDutySince = Object.fromEntries((openShifts.data ?? []).map((s) => [s.guard_id, moment(s.started_at, today)]));

  return (
    <Guards
      guards={guards.filter((g) => !g.deactivated_at)}
      deactivated={guards.filter((g) => g.deactivated_at)}
      onDutySince={onDutySince}
    />
  );
}
