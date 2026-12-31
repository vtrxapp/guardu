import { requireProfile } from "@/lib/auth";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { Households } from "./households";

export default async function HouseholdsPage() {
  const { profile } = await requireProfile();
  const supabase = await createClient();

  // Every row, because the counts on this page come from them.
  const [houses, residents] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("houses")
        .select("id, label", { count: "exact" })
        .eq("estate_id", profile.estate_id)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, house_id, avatar_url, is_primary_contact, deactivated_at", { count: "exact" })
        .eq("estate_id", profile.estate_id)
        .eq("role", "resident")
        .order("id")
        .range(from, to),
    ),
  ]);

  return (
    <Households
      houses={houses}
      residents={residents.filter((r) => !r.deactivated_at)}
      deactivated={residents.filter((r) => r.deactivated_at)}
    />
  );
}
