import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { harareToday } from "@/lib/time";
import { moment } from "@/lib/visitors";
import { Guards } from "./guards";

export default async function GuardsPage() {
  const { profile } = await requireProfile();
  const supabase = await createClient();

  const [guards, openShifts] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, avatar_url, deactivated_at")
      .eq("estate_id", profile.estate_id)
      .eq("role", "guard")
      .order("full_name"),
    supabase.from("shifts").select("guard_id, started_at").eq("estate_id", profile.estate_id).is("ended_at", null),
  ]);
  const failed = guards.error ?? openShifts.error;
  if (failed) throw new Error(`Could not load guards: ${failed.message}`);

  const today = harareToday();
  const onDutySince = Object.fromEntries((openShifts.data ?? []).map((s) => [s.guard_id, moment(s.started_at, today)]));

  const people = guards.data ?? [];
  return (
    <Guards
      guards={people.filter((g) => !g.deactivated_at)}
      deactivated={people.filter((g) => g.deactivated_at)}
      onDutySince={onDutySince}
    />
  );
}
