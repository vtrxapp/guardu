import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { harareDateOf, harareToday } from "@/lib/time";
import { relativeDay } from "@/lib/visitors";
import { BlockedList } from "./blocked-list";

export default async function BlockedPage() {
  const { profile } = await requireProfile();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blocked_list")
    .select("id, visitor_name, vehicle_plate, reason, created_at")
    .eq("estate_id", profile.estate_id)
    .order("created_at", { ascending: false });
  // An empty list would wrongly say that nobody is blocked.
  if (error) throw new Error(`Could not load the blocked list: ${error.message}`);

  const today = harareToday();
  const day = (at: string) => {
    const label = relativeDay(harareDateOf(at), today);
    return /^(Today|Yesterday)$/.test(label) ? label.toLowerCase() : label;
  };

  return <BlockedList entries={(data ?? []).map(({ created_at, ...entry }) => ({ ...entry, since: day(created_at) }))} />;
}
