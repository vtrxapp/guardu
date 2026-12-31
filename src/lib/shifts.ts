import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { harareDayRangeUtc, harareToday } from "@/lib/time";

// Called right after a guard signs in. Closes any shift they left open
// (e.g. they closed the app without signing out last time) and starts a
// fresh one, so "on duty right now" on the manager dashboard always
// reflects a guard's latest sign-in rather than piling up stale rows.
export async function openGuardShift(estateId: string, guardId: string) {
  const supabase = await createClient();
  await supabase.from("shifts").update({ ended_at: new Date().toISOString() }).eq("guard_id", guardId).is("ended_at", null);
  await supabase.from("shifts").insert({ estate_id: estateId, guard_id: guardId });
}

// Called right before a guard signs out. Closes their open shift, if any.
export async function closeGuardShift(guardId: string) {
  const supabase = await createClient();
  await supabase.from("shifts").update({ ended_at: new Date().toISOString() }).eq("guard_id", guardId).is("ended_at", null);
}

// The part of a guard's duty that falls on today's Harare calendar day,
// however many times they've signed in and out since midnight. Cached per
// request so the header and the shift log can both ask for it. A failed
// lookup is its own answer: it must never look like "no shift today".
export const getTodayShift = cache(async function getTodayShift(guardId: string) {
  const supabase = await createClient();
  const { start: dayStart, end: dayEnd } = harareDayRangeUtc(harareToday());

  // A shift that started yesterday and is still open (or ended after
  // midnight) overlaps today even though started_at is before dayStart -
  // filtering on started_at alone would drop it and show "no shift
  // recorded" for a guard who's actually on duty right now. The ended_at
  // bound is a strict "gt" (not "gte"): a shift that ended exactly at the
  // day boundary belongs entirely to yesterday and doesn't overlap today's
  // half-open [dayStart, dayEnd) range at all.
  const { data, error } = await supabase
    .from("shifts")
    .select("started_at, ended_at")
    .eq("guard_id", guardId)
    .lt("started_at", dayEnd)
    .or(`ended_at.is.null,ended_at.gt.${dayStart}`)
    .order("started_at", { ascending: true });

  if (error) {
    console.error("today's shift query failed", error);
    return { ok: false as const };
  }

  const first = data[0];
  const last = data[data.length - 1];
  if (!first || !last) return { ok: true as const, shift: null };

  const shift = {
    // If the first shift actually started before today (it spans midnight),
    // showing its real clock-in time as "today"'s would read as if it
    // started today when it didn't - clamp it to the day boundary instead.
    startedAt: new Date(first.started_at) < new Date(dayStart) ? dayStart : first.started_at,
    /** null while the guard is still on duty. */
    endedAt: last.ended_at as string | null,
    /** When the shift they're on right now began; null when off duty. */
    onDutySince: last.ended_at === null ? (last.started_at as string) : null,
  };
  return { ok: true as const, shift };
});
