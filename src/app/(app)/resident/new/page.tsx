import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { harareNowTime, harareToday } from "@/lib/time";
import { loadVisitors, visitorHref } from "../load-visitors";
import { NewPassForm } from "./new-pass-form";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function NewPassPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; pass?: string }>;
}) {
  const { profile } = await requireProfile();
  if (profile.role !== "resident") {
    redirect(`/${profile.role}`);
  }

  const { saved, pass } = await searchParams;
  const supabase = await createClient();
  const [{ data: savedVisitors }, { data: entryPasses }, { data: earlierPass }, { groups }] = await Promise.all([
    supabase
      .from("saved_visitors")
      .select("id, full_name, phone, vehicle_plate")
      .eq("resident_id", profile.id)
      .order("full_name"),
    // Entry passes this resident could link a new exit pass to, so using the
    // exit pass can close out that guest's current visit instead of only
    // ever recording an unpaired exit.
    supabase
      .from("visitor_passes")
      .select("id, visitor_name, visitor_phone, vehicle_plate, pass_type")
      .eq("resident_id", profile.id)
      .eq("pass_kind", "entry")
      .eq("status", "active")
      .order("created_at", { ascending: false }),
    // "Invite again" for someone who was never saved starts from their last pass.
    typeof pass === "string" && UUID.test(pass)
      ? supabase
          .from("visitor_passes")
          .select("visitor_name, visitor_phone, vehicle_plate")
          .eq("id", pass)
          .eq("resident_id", profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    loadVisitors(profile.id),
  ]);

  return (
    <NewPassForm
      savedVisitors={savedVisitors ?? []}
      entryPasses={entryPasses ?? []}
      insideGuests={groups.inside.map((p) => ({ href: visitorHref(p), name: p.visitor_name, phone: p.visitor_phone }))}
      initialSavedId={typeof saved === "string" ? saved : null}
      initialVisitor={
        earlierPass
          ? { name: earlierPass.visitor_name, phone: earlierPass.visitor_phone, plate: earlierPass.vehicle_plate ?? "" }
          : null
      }
      now={{ today: harareToday(), time: harareNowTime() }}
    />
  );
}
