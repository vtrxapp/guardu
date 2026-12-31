"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withToast } from "@/lib/toast-redirect";
import { harareNowTime, harareToday } from "@/lib/time";
import { dueOut } from "@/lib/visit-times";
import { LONGEST_VISIT_DAYS, scheduleProblem } from "@/lib/visitors";
import { generatePassCode } from "@/lib/pass-code";

export type ActionResult = { ok: true } | { ok: false; message: string };

// Moves a pass nobody has used yet to other days or times. A repeat pass
// keeps its days of the week; its last day can move, which is how it's
// extended.
export async function reschedulePass(
  passId: string,
  input: { date: string; leaveDate: string; start: string; end: string },
): Promise<ActionResult> {
  const { profile } = await requireProfile();
  if (profile.role !== "resident") {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: pass } = await supabase
    .from("visitor_passes")
    .select("id, status, pass_type, pass_kind, valid_from, recurring_days")
    .eq("id", passId)
    .eq("resident_id", profile.id)
    .maybeSingle();

  if (!pass || pass.status !== "active") {
    return { ok: false, message: "This pass can no longer be changed." };
  }

  const repeat = pass.pass_type === "recurring";
  const from = repeat ? pass.valid_from : input.date;
  const until = !repeat && pass.pass_kind === "exit" ? input.date : input.leaveDate;
  const now = { today: harareToday(), time: harareNowTime() };
  const problem = scheduleProblem(
    { repeat, date: from, leaveDate: until, from, until, days: pass.recurring_days ?? [], start: input.start, end: input.end },
    now,
  );
  if (problem) return { ok: false, message: problem };
  // Leaving a day as it was is fine, even once it has begun.
  if (!repeat && from < now.today && from !== pass.valid_from) {
    return { ok: false, message: "That day has already passed." };
  }

  const { data: updatedRows, error } = await supabase
    .from("visitor_passes")
    .update({ valid_from: from, valid_until: until, arrival_time_start: input.start, arrival_time_end: input.end })
    .eq("id", passId)
    .eq("resident_id", profile.id)
    .eq("status", "active")
    .select("id");

  // The status filter means a pass that got used/cancelled between the
  // check above and this write (e.g. a guard let the visitor in in the
  // meantime) won't match any row - and Supabase reports no error for a
  // zero-row update, so that has to be treated as a failure too, or this
  // would report success for an edit that didn't actually apply.
  if (error || !updatedRows || updatedRows.length === 0) {
    return { ok: false, message: "Something went wrong. Please try again." };
  }

  return { ok: true };
}

export type ExtendResult = { ok: true; until: string } | { ok: false; message: string };

// Lets a visitor who is inside stay longer. Only this visit changes: a repeat
// pass is back to its usual times the next time they come.
export async function extendVisit(
  entryLogId: string,
  input: { minutes: number } | { date: string; time: string },
): Promise<ExtendResult> {
  const { profile } = await requireProfile();
  if (profile.role !== "resident") {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: visit } = await supabase
    .from("entry_log")
    .select("id, result, exit_confirmed_at, expected_out_at, extended_until")
    .eq("id", entryLogId)
    .maybeSingle();
  if (!visit || visit.result !== "allowed" || visit.exit_confirmed_at) {
    return { ok: false, message: "They have already left." };
  }

  let until: number;
  if ("minutes" in input) {
    // From when they were due to leave, or from now if that has passed.
    until = Math.max(Date.parse(dueOut(visit) ?? ""), Date.now()) + input.minutes * 60_000;
  } else {
    until = Date.parse(`${input.date}T${input.time}:00+02:00`);
  }
  if (!Number.isFinite(until)) return { ok: false, message: "Choose a day and a time." };
  if (until <= Date.now()) return { ok: false, message: "Choose a time that hasn't passed yet." };
  if (until > Date.now() + LONGEST_VISIT_DAYS * 24 * 60 * 60_000) {
    return { ok: false, message: `A visit can be extended by up to ${LONGEST_VISIT_DAYS} days.` };
  }

  const untilIso = new Date(until).toISOString();
  const { data: updated, error } = await supabase
    .from("entry_log")
    .update({ extended_until: untilIso })
    .eq("id", entryLogId)
    .is("exit_confirmed_at", null)
    .select("id");
  if (error || !updated || updated.length === 0) {
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  return { ok: true, until: untilIso };
}

export async function cancelPass(passId: string) {
  const { profile } = await requireProfile();
  if (profile.role !== "resident") {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: updatedRows, error } = await supabase
    .from("visitor_passes")
    .update({ status: "cancelled" })
    .eq("id", passId)
    .eq("resident_id", profile.id)
    .eq("status", "active")
    .select("id");

  // Supabase reports no error when the update matches zero rows (the pass
  // was already used/cancelled by the time this runs), so an empty result
  // has to be treated as a failure too, or the resident would see "Pass
  // cancelled" for a pass that was never actually cancelled here.
  if (error || !updatedRows || updatedRows.length === 0) {
    redirect(withToast("/resident", "error", "Could not cancel the pass. Please try again."));
  }

  redirect(withToast("/resident", "success", "Pass cancelled"));
}

export type GenerateExitCodeResult = { ok: true; code: string } | { ok: false; message: string };

// Lets a resident generate a one-time code for a guard to check at the gate
// when a visitor who has already arrived (an "allowed" entry_log row) is
// ready to leave. Idempotent: calling this again for a visit that already
// has a code just returns that same code instead of generating a new one.
export async function generateExitCode(entryLogId: string): Promise<GenerateExitCodeResult> {
  const { profile } = await requireProfile();
  if (profile.role !== "resident") {
    redirect("/");
  }

  const supabase = await createClient();

  const { data: visit } = await supabase
    .from("entry_log")
    .select("id, result, exit_code, exit_confirmed_at")
    .eq("id", entryLogId)
    .maybeSingle();

  if (!visit) {
    return { ok: false, message: "This visit could not be found." };
  }
  if (visit.exit_code) {
    return { ok: true, code: visit.exit_code };
  }
  if (visit.result !== "allowed" || visit.exit_confirmed_at) {
    return { ok: false, message: "This visit has already ended." };
  }

  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generatePassCode();
    const { data: updated, error } = await supabase
      .from("entry_log")
      .update({ exit_code: code, exit_code_generated_at: new Date().toISOString() })
      .eq("id", entryLogId)
      .is("exit_code", null)
      .select("id");

    if (!error && updated && updated.length > 0) {
      return { ok: true, code };
    }

    if (error && (error as { code?: string }).code !== "23505") {
      return { ok: false, message: "Something went wrong. Please try again." };
    }

    if (!error && (!updated || updated.length === 0)) {
      // A concurrent request (e.g. a double-tap) already generated a code
      // for this visit - fetch and return it instead of retrying a
      // precondition that will never be true again.
      const { data: fresh } = await supabase.from("entry_log").select("exit_code").eq("id", entryLogId).maybeSingle();
      return fresh?.exit_code
        ? { ok: true, code: fresh.exit_code }
        : { ok: false, message: "Something went wrong. Please try again." };
    }
    // error.code === "23505": this code collided with another estate-wide
    // pending exit code - loop and try a fresh one.
  }

  return { ok: false, message: "Could not generate a unique code. Please try again." };
}
