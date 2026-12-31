import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ResidentsAndHouses } from "./residents-and-houses";

export default async function ResidentsPage() {
  const { profile } = await requireProfile();
  const supabase = await createClient();

  const [houses, residents] = await Promise.all([
    supabase.from("houses").select("id, label").eq("estate_id", profile.estate_id).order("label"),
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, house_id, avatar_url")
      .eq("estate_id", profile.estate_id)
      .eq("role", "resident")
      .order("full_name"),
  ]);
  const failed = houses.error ?? residents.error;
  if (failed) throw new Error(`Could not load residents and houses: ${failed.message}`);

  return <ResidentsAndHouses houses={houses.data ?? []} residents={residents.data ?? []} />;
}
