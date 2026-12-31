"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { evaluatePassValidity, isVisitorBlocked, type GateReason } from "@/lib/gate-check";
import { harareIsoDow, harareNowTime, harareToday, type PassWindow } from "@/lib/time";
import { normalizePhone } from "@/lib/phone";
import { sendPushToResident } from "@/lib/push";
import { arrivingNow, describePunctuality, dueOut } from "@/lib/visit-times";
import { visitTimes } from "@/lib/visitors";

type PassDetails = {
  id: string;
  visitor_name: string;
  visitor_phone: string;
  vehicle_plate: string | null;
  house_label: string;
  resident_name: string | null;
  pass_type: "one_visit" | "recurring";
  valid_from: string;
  valid_until: string;
  arrival_time_start: string;
  arrival_time_end: string;
  /** e.g. "10 AM to 2 PM". */
  expected: string;
  /** e.g. "20 min early", or null when they're about on time. */
  punctuality: string | null;
};

export type CheckCodeResult =
  | { status: "rate_limited" }
  | { status: "denied"; reason: GateReason; window?: PassWindow; usedAt?: string }
  | { status: "already_inside"; pass: PassDetails; entryLogId: string; arrivedAt: string }
  | { status: "valid"; pass: PassDetails };

async function requireGuard() {
  const { profile } = await requireProfile();
  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }
  return profile;
}

// Retries an audit insert once before giving up. These records matter for
// spotting outages and counting attempts, so a single transient failure
// shouldn't lose them - but there's no durable local queue to fall back on
// here, so one retry is the practical limit before just logging it.
async function insertAuditRecord(insert: () => PromiseLike<{ error: unknown }>, label: string): Promise<void> {
  const first = await insert();
  if (!first.error) return;
  const second = await insert();
  if (second.error) console.error(`${label} failed during outage (retried once)`, second.error);
}

export async function checkCode(rawCode: string): Promise<CheckCodeResult> {
  const profile = await requireGuard();
  const code = rawCode.trim();

  if (!/^\d{6}$/.test(code)) {
    return { status: "denied", reason: "not_found" };
  }

  const supabase = await createClient();

  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count: recentAttempts } = await supabase
    .from("code_check_attempts")
    .select("id", { count: "exact", head: true })
    .eq("guard_id", profile.id)
    .gte("created_at", oneMinuteAgo);

  if ((recentAttempts ?? 0) >= 10) {
    return { status: "rate_limited" };
  }

  const { data: pass } = await supabase
    .from("visitor_passes")
    .select(
      "id, visitor_name, visitor_phone, vehicle_plate, pass_type, pass_kind, status, valid_from, valid_until, arrival_time_start, arrival_time_end, recurring_days, house:houses(label), resident:profiles!visitor_passes_resident_id_fkey(full_name)",
    )
    .eq("estate_id", profile.estate_id)
    .eq("code", code)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let isBlocked = false;
  if (pass) {
    const { data: blockedRows, error: blockedError } = await supabase
      .from("blocked_list")
      .select("visitor_name, vehicle_plate")
      .eq("estate_id", profile.estate_id);
    if (blockedError) {
      // Fail safe: still deny entry if the blocked list can't be read, but
      // say so distinctly rather than claiming this specific visitor is
      // blocked - a guard seeing a run of "blocked" denials would have no
      // way to tell a lookup outage from an actual block, and this way the
      // denial is also logged under its own reason for operators to spot.
      console.error("blocked_list lookup failed in checkCode", blockedError);
      await insertAuditRecord(
        () => supabase.from("code_check_attempts").insert({ estate_id: profile.estate_id, guard_id: profile.id }),
        "code_check_attempts insert",
      );
      await insertAuditRecord(
        () =>
          supabase.from("entry_log").insert({
            estate_id: profile.estate_id,
            pass_id: pass.id,
            guard_id: profile.id,
            result: "denied",
            reason: "verification_unavailable",
          }),
        "entry_log insert",
      );
      return { status: "denied", reason: "verification_unavailable" };
    }
    isBlocked = isVisitorBlocked(blockedRows ?? [], pass.visitor_name, pass.vehicle_plate);
  }

  const now = { today: harareToday(), time: harareNowTime(), isoDow: harareIsoDow() };
  const result = evaluatePassValidity(pass, isBlocked, now);

  if (!result.ok) {
    await supabase.from("code_check_attempts").insert({ estate_id: profile.estate_id, guard_id: profile.id });
    await supabase.from("entry_log").insert({
      estate_id: profile.estate_id,
      pass_id: pass?.id ?? null,
      guard_id: profile.id,
      result: "denied",
      reason: result.reason,
    });

    const showWindow = pass && (result.reason === "not_yet_valid" || result.reason === "expired");
    const window: PassWindow | undefined = showWindow
      ? {
          pass_type: pass.pass_type as "one_visit" | "recurring",
          valid_from: pass.valid_from,
          valid_until: pass.valid_until,
          arrival_time_start: pass.arrival_time_start,
          arrival_time_end: pass.arrival_time_end,
          recurring_days: pass.recurring_days,
        }
      : undefined;

    // Purely to help the guard explain the refusal - if this lookup fails the
    // code is still refused, just without saying when it was used.
    let usedAt: string | undefined;
    if (pass && result.reason === "used") {
      const { data: lastEntry } = await supabase
        .from("entry_log")
        .select("time_in")
        .eq("pass_id", pass.id)
        .eq("result", "allowed")
        .order("time_in", { ascending: false })
        .limit(1)
        .maybeSingle();
      usedAt = lastEntry?.time_in;
    }

    return { status: "denied", reason: result.reason, window, usedAt };
  }

  const house = Array.isArray(pass!.house) ? pass!.house[0] : pass!.house;
  const resident = Array.isArray(pass!.resident) ? pass!.resident[0] : pass!.resident;

  const details: PassDetails = {
    id: pass!.id,
    visitor_name: pass!.visitor_name,
    visitor_phone: pass!.visitor_phone,
    vehicle_plate: pass!.vehicle_plate,
    house_label: house?.label ?? "",
    resident_name: resident?.full_name ?? null,
    pass_type: pass!.pass_type as "one_visit" | "recurring",
    valid_from: pass!.valid_from,
    valid_until: pass!.valid_until,
    arrival_time_start: pass!.arrival_time_start,
    arrival_time_end: pass!.arrival_time_end,
    expected: visitTimes(pass as Parameters<typeof visitTimes>[0], now.today),
    punctuality: describePunctuality(arrivingNow(pass as Parameters<typeof arrivingNow>[0], now)),
  };

  // A repeat visitor whose last exit was never recorded, or someone using a
  // code that already let a person in. The guard can see which it is.
  const { data: open } = await supabase
    .from("entry_log")
    .select("id, time_in")
    .eq("pass_id", details.id)
    .eq("result", "allowed")
    .eq("exit_only", false)
    .is("exit_confirmed_at", null)
    .limit(1)
    .maybeSingle();
  if (open) return { status: "already_inside", pass: details, entryLogId: open.id, arrivedAt: open.time_in };

  return { status: "valid", pass: details };
}

export type ConfirmEntryResult = { ok: true } | { ok: false; message: string };

export async function confirmEntry(passId: string, decision: "allow" | "deny"): Promise<ConfirmEntryResult> {
  const profile = await requireGuard();

  // Decision comes from the client as a plain string, so TypeScript's
  // "allow" | "deny" type doesn't actually stop anything else arriving
  // here - treat anything but exactly "deny" as an allow would wrongly
  // let through a malformed or unexpected value.
  if (decision !== "allow" && decision !== "deny") {
    return { ok: false, message: "Invalid decision." };
  }

  const supabase = await createClient();

  const { data: pass } = await supabase
    .from("visitor_passes")
    .select("id, estate_id, pass_type, pass_kind, status, resident_id, visitor_name")
    .eq("id", passId)
    .single();

  if (!pass) {
    return { ok: false, message: "This pass could not be found." };
  }
  if (pass.pass_kind !== "entry") {
    return { ok: false, message: "This is an exit code, so it can't be used to let someone in." };
  }

  const { data: estate } = await supabase.from("estates").select("name").eq("id", pass.estate_id).single();
  const estateName = estate?.name ?? "";

  if (decision === "deny") {
    const { error: logError } = await supabase.from("entry_log").insert({
      estate_id: pass.estate_id,
      pass_id: pass.id,
      guard_id: profile.id,
      result: "denied",
      reason: "Denied by guard",
    });
    if (logError) {
      return { ok: false, message: "Could not record this decision. Please try again." };
    }
    after(() =>
      sendPushToResident(pass.resident_id, {
        title: "Visitor denied",
        body: `${estateName}\n${pass.visitor_name} was not let in at the gate.`,
        url: "/resident",
      }),
    );
    return { ok: true };
  }

  if (pass.pass_type === "one_visit") {
    const { data: claimed } = await supabase
      .from("visitor_passes")
      .update({ status: "used" })
      .eq("id", pass.id)
      .eq("status", "active")
      .select("id");

    if (!claimed || claimed.length === 0) {
      return {
        ok: false,
        message: "This pass changed since you checked it (already used or cancelled). Please check the code again.",
      };
    }
  } else if (pass.status !== "active") {
    return {
      ok: false,
      message: "This pass is no longer active. Please check the code again.",
    };
  }

  const { error: logError } = await supabase.from("entry_log").insert({
    estate_id: pass.estate_id,
    pass_id: pass.id,
    guard_id: profile.id,
    result: "allowed",
  });
  if (logError) {
    if (pass.pass_type === "one_visit") {
      // We already claimed the pass (status -> "used") above, but nothing
      // was actually recorded - put it back so the guard can retry instead
      // of the visitor being stuck with a "used" pass and no entry logged.
      const { data: restored, error: restoreError } = await supabase
        .from("visitor_passes")
        .update({ status: "active" })
        .eq("id", pass.id)
        .eq("status", "used")
        .select("id");

      // If the restore itself failed, telling the guard to "try again" is
      // misleading - the pass is still stuck "used", so a retry would just
      // fail again with no record of the original visit either. Say so
      // plainly instead of implying a simple retry will work.
      if (restoreError || !restored || restored.length === 0) {
        return {
          ok: false,
          message:
            "Could not record this decision, and could not reopen the pass either. Use manual entry or contact the estate manager - don't just retry this code.",
        };
      }
    }
    // The database allows one open visit per pass, so a second tablet (or a
    // second tap) can't let the same visitor in twice.
    if (logError.code === "23505") {
      return { ok: false, message: "They have already been let in. Check the code again to see when." };
    }
    return { ok: false, message: "Could not record this decision. Please try again." };
  }
  after(() =>
    sendPushToResident(pass.resident_id, {
      title: "Visitor let in",
      body: `${estateName}\n${pass.visitor_name} was let in at the gate.`,
      url: "/resident",
    }),
  );

  return { ok: true };
}

export type CheckExitCodeResult =
  | { status: "rate_limited" }
  | { status: "denied"; reason: GateReason }
  | {
      status: "valid";
      visit:
        | {
            kind: "arrival";
            entryLogId: string;
            visitorName: string;
            houseLabel: string;
            vehiclePlate: string | null;
            arrivedAt: string;
            dueOutAt: string | null;
          }
        | {
            kind: "standing_pass";
            exitPassId: string;
            visitorName: string;
            houseLabel: string;
            vehiclePlate: string | null;
          };
    };

// Mirrors checkCode, but looks up an exit instead of an entry. Two kinds of
// exit code exist: a one-time code the resident generated after this guest
// already arrived ("arrival", looked up by entry_log.exit_code), and a
// standing entry/exit-style pass the resident created in advance ("standing
// pass", looked up by visitor_passes where pass_kind = 'exit', validated
// the same way an entry code is).
export async function checkExitCode(rawCode: string): Promise<CheckExitCodeResult> {
  const profile = await requireGuard();
  const code = rawCode.trim();

  if (!/^\d{6}$/.test(code)) {
    return { status: "denied", reason: "not_found" };
  }

  const supabase = await createClient();

  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count: recentAttempts } = await supabase
    .from("code_check_attempts")
    .select("id", { count: "exact", head: true })
    .eq("guard_id", profile.id)
    .gte("created_at", oneMinuteAgo);

  if ((recentAttempts ?? 0) >= 10) {
    return { status: "rate_limited" };
  }

  const { data: visit } = await supabase
    .from("entry_log")
    .select("id, time_in, expected_out_at, extended_until, visitor_name, vehicle_plate, house:houses(label)")
    .eq("estate_id", profile.estate_id)
    .eq("exit_code", code)
    .is("exit_confirmed_at", null)
    .maybeSingle();

  if (visit) {
    const house = Array.isArray(visit.house) ? visit.house[0] : visit.house;

    return {
      status: "valid",
      visit: {
        kind: "arrival",
        entryLogId: visit.id,
        visitorName: visit.visitor_name ?? "",
        houseLabel: house?.label ?? "",
        vehiclePlate: visit.vehicle_plate,
        arrivedAt: visit.time_in,
        dueOutAt: dueOut(visit),
      },
    };
  }

  const { data: exitPass } = await supabase
    .from("visitor_passes")
    .select(
      "id, visitor_name, vehicle_plate, pass_type, pass_kind, status, valid_from, valid_until, arrival_time_start, arrival_time_end, recurring_days, house:houses(label)",
    )
    .eq("estate_id", profile.estate_id)
    .eq("code", code)
    .eq("pass_kind", "exit")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // A standing exit pass isn't about letting someone in, so the blocked
  // list (which exists to stop entry) has no bearing on whether a guest
  // already on the property may leave.
  const result = evaluatePassValidity(
    exitPass,
    false,
    { today: harareToday(), time: harareNowTime(), isoDow: harareIsoDow() },
    "exit",
  );

  if (!result.ok) {
    await supabase.from("code_check_attempts").insert({ estate_id: profile.estate_id, guard_id: profile.id });
    return { status: "denied", reason: result.reason };
  }

  const exitHouse = Array.isArray(exitPass!.house) ? exitPass!.house[0] : exitPass!.house;

  return {
    status: "valid",
    visit: {
      kind: "standing_pass",
      exitPassId: exitPass!.id,
      visitorName: exitPass!.visitor_name,
      houseLabel: exitHouse?.label ?? "",
      vehiclePlate: exitPass!.vehicle_plate,
    },
  };
}

// Records that someone who was let in has left: with the exit code the guard
// has just checked, or without one when the visitor has none to show.
async function recordExit(entryLogId: string, guardId: string, withoutCode: boolean): Promise<ConfirmEntryResult> {
  const supabase = await createClient();

  const { data: visit } = await supabase
    .from("entry_log")
    .select("id, estate_id, exit_code, exit_confirmed_at, approved_by, visitor_name, pass:visitor_passes(resident_id)")
    .eq("id", entryLogId)
    .maybeSingle();

  if (!visit || visit.exit_confirmed_at || (!withoutCode && !visit.exit_code)) {
    return { ok: false, message: "This visit could not be found, or they have already been signed out." };
  }

  const { data: updated, error } = await supabase
    .from("entry_log")
    .update({
      exit_confirmed_at: new Date().toISOString(),
      exit_confirmed_by: guardId,
      ...(withoutCode ? { exit_without_code: true } : {}),
    })
    .eq("id", entryLogId)
    .is("exit_confirmed_at", null)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { ok: false, message: "Could not record the exit. Please try again." };
  }

  const passInfo = Array.isArray(visit.pass) ? visit.pass[0] : visit.pass;
  const tell = passInfo?.resident_id ?? visit.approved_by;
  if (tell) {
    const { data: estate } = await supabase.from("estates").select("name").eq("id", visit.estate_id).single();
    const estateName = estate?.name ?? "";
    after(() =>
      sendPushToResident(tell, {
        title: "Visitor exited",
        body: `${estateName}\n${visit.visitor_name ?? "Your visitor"} has left the estate.`,
        url: "/resident",
      }),
    );
  }

  return { ok: true };
}

async function confirmStandingPassExit(exitPassId: string, guardId: string, estateId: string): Promise<ConfirmEntryResult> {
  const supabase = await createClient();

  const { data: exitPass } = await supabase
    .from("visitor_passes")
    .select("id, estate_id, resident_id, visitor_name, vehicle_plate, house_id, code, pass_type, status, linked_pass_id")
    .eq("id", exitPassId)
    .eq("estate_id", estateId)
    .maybeSingle();

  if (!exitPass || exitPass.status !== "active") {
    return { ok: false, message: "This exit code could not be found or is no longer active. Please check it again." };
  }

  async function restoreOneVisitExitPass(): Promise<boolean> {
    if (exitPass!.pass_type !== "one_visit") return true;
    const { data: restored, error: restoreError } = await supabase
      .from("visitor_passes")
      .update({ status: "active" })
      .eq("id", exitPass!.id)
      .eq("status", "used")
      .select("id");
    return !restoreError && !!restored && restored.length > 0;
  }

  if (exitPass.pass_type === "one_visit") {
    const { data: claimed } = await supabase
      .from("visitor_passes")
      .update({ status: "used" })
      .eq("id", exitPass.id)
      .eq("status", "active")
      .select("id");

    if (!claimed || claimed.length === 0) {
      return {
        ok: false,
        message: "This exit code changed since you checked it (already used or cancelled). Please check it again.",
      };
    }
  }

  // If this exit pass is linked to a specific entry pass, try to close out
  // that guest's current open visit - this is what flips their status from
  // "still inside" to "departed" on the resident's own pass. If there's
  // nothing open to close (no link, already departed, or lost a race),
  // fall back to logging a brand new, unpaired exit event instead, so the
  // exit is still recorded and the resident is still notified either way.
  let closedExistingVisit = false;

  if (exitPass.linked_pass_id) {
    const { data: openVisit } = await supabase
      .from("entry_log")
      .select("id")
      .eq("estate_id", exitPass.estate_id)
      .eq("pass_id", exitPass.linked_pass_id)
      .eq("result", "allowed")
      .is("exit_confirmed_at", null)
      .order("time_in", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (openVisit) {
      const { data: updated, error } = await supabase
        .from("entry_log")
        .update({
          exit_code: exitPass.code,
          exit_code_generated_at: new Date().toISOString(),
          exit_confirmed_at: new Date().toISOString(),
          exit_confirmed_by: guardId,
        })
        .eq("id", openVisit.id)
        .is("exit_confirmed_at", null)
        .select("id");

      closedExistingVisit = !error && !!updated && updated.length > 0;
    }
  }

  if (!closedExistingVisit) {
    const { error: logError } = await supabase.from("entry_log").insert({
      estate_id: exitPass.estate_id,
      pass_id: exitPass.id,
      guard_id: guardId,
      result: "allowed",
      visitor_name: exitPass.visitor_name,
      vehicle_plate: exitPass.vehicle_plate,
      house_id: exitPass.house_id,
      exit_code: exitPass.code,
      exit_code_generated_at: new Date().toISOString(),
      exit_confirmed_at: new Date().toISOString(),
      exit_confirmed_by: guardId,
    });

    if (logError) {
      if (!(await restoreOneVisitExitPass())) {
        return {
          ok: false,
          message:
            "Could not record this exit, and could not reopen the exit code either. Use manual entry logging or contact the estate manager - don't just retry this code.",
        };
      }
      return { ok: false, message: "Could not record the exit. Please try again." };
    }
  }

  const { data: estate } = await supabase.from("estates").select("name").eq("id", exitPass.estate_id).single();
  const estateName = estate?.name ?? "";
  after(() =>
    sendPushToResident(exitPass.resident_id, {
      title: "Visitor exited",
      body: `${estateName}\n${exitPass.visitor_name} has left the estate.`,
      url: "/resident",
    }),
  );

  return { ok: true };
}

export async function confirmExit(
  target: { kind: "arrival"; entryLogId: string } | { kind: "standing_pass"; exitPassId: string },
): Promise<ConfirmEntryResult> {
  const profile = await requireGuard();

  if (target.kind === "arrival") {
    return recordExit(target.entryLogId, profile.id, false);
  }
  return confirmStandingPassExit(target.exitPassId, profile.id, profile.estate_id);
}

// For someone leaving with no code to show, from the list of who is inside.
export async function signOutWithoutCode(entryLogId: string): Promise<ConfirmEntryResult> {
  const profile = await requireGuard();
  return recordExit(entryLogId, profile.id, true);
}

export type HouseOption = { id: string; label: string };

export async function listHouses(): Promise<HouseOption[]> {
  const profile = await requireGuard();
  const supabase = await createClient();
  const { data } = await supabase
    .from("houses")
    .select("id, label")
    .eq("estate_id", profile.estate_id)
    .order("label");
  return data ?? [];
}

export type HouseContact = { id: string; full_name: string; phone: string | null };

export async function getHouseContacts(houseId: string): Promise<HouseContact[]> {
  await requireGuard();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, phone")
    .eq("house_id", houseId)
    .eq("role", "resident")
    .is("deactivated_at", null)
    // The main contact is the one to try first.
    .order("is_primary_contact", { ascending: false })
    .order("full_name");
  return data ?? [];
}

export type ManualEntryResult = { ok: true } | { ok: false; message: string };

// Logged only after the guard has called the resident directly and the
// resident verbally approved the visitor - used when there's no code to
// check, not as a guard's own unilateral override.
export async function logManualEntry(input: {
  houseId: string;
  approvedByProfileId: string;
  visitorName: string;
  visitorPhone: string;
  vehiclePlate: string;
  decision: "allow" | "deny";
}): Promise<ManualEntryResult> {
  const profile = await requireGuard();
  const visitorName = input.visitorName.trim();
  if (!visitorName) {
    return { ok: false, message: "Enter the visitor's name." };
  }

  const rawPhone = input.visitorPhone.trim();
  if (!rawPhone) {
    return { ok: false, message: "Enter the visitor's phone number." };
  }
  const visitorPhone = normalizePhone(rawPhone);
  if (!visitorPhone) {
    return { ok: false, message: "Enter a valid phone number." };
  }

  const vehiclePlate = input.vehiclePlate.trim();
  if (!vehiclePlate) {
    return { ok: false, message: "Enter the vehicle's plate number." };
  }

  const supabase = await createClient();

  const { data: house } = await supabase
    .from("houses")
    .select("id")
    .eq("id", input.houseId)
    .eq("estate_id", profile.estate_id)
    .maybeSingle();
  if (!house) {
    return { ok: false, message: "That house could not be found." };
  }

  const { data: approver } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", input.approvedByProfileId)
    .eq("house_id", input.houseId)
    .eq("role", "resident")
    .is("deactivated_at", null)
    .maybeSingle();
  if (!approver) {
    return { ok: false, message: "Could not confirm that resident. Please try again." };
  }

  if (input.decision === "allow") {
    const { data: blockedRows, error: blockedError } = await supabase
      .from("blocked_list")
      .select("visitor_name, vehicle_plate")
      .eq("estate_id", profile.estate_id);
    if (blockedError) {
      // Fail safe (still refuse to log this as allowed), but say so
      // distinctly from an actual block so this doesn't look like the
      // visitor was really on the blocked list.
      console.error("blocked_list lookup failed in logManualEntry", blockedError);
      return {
        ok: false,
        message: "Could not verify the blocked list right now. Please try again or contact the estate manager.",
      };
    }
    if (isVisitorBlocked(blockedRows ?? [], visitorName, vehiclePlate)) {
      return {
        ok: false,
        message: "This visitor is on the blocked list. Contact the estate manager before letting them in.",
      };
    }
  }

  const { error: logError } = await supabase.from("entry_log").insert({
    estate_id: profile.estate_id,
    guard_id: profile.id,
    house_id: input.houseId,
    approved_by: input.approvedByProfileId,
    visitor_name: visitorName,
    visitor_phone: visitorPhone,
    vehicle_plate: vehiclePlate,
    result: input.decision === "allow" ? "allowed" : "denied",
    reason: input.decision === "deny" ? "Turned away after a phone call with the resident" : null,
  });
  if (logError) {
    return { ok: false, message: "Could not record this decision. Please try again." };
  }

  const { data: estate } = await supabase.from("estates").select("name").eq("id", profile.estate_id).single();
  const estateName = estate?.name ?? "";

  after(() =>
    sendPushToResident(input.approvedByProfileId, {
      title: input.decision === "allow" ? "Visitor let in" : "Visitor denied",
      body: `${estateName}\n${
        input.decision === "allow"
          ? `${visitorName} was let in at the gate.`
          : `${visitorName} was not let in at the gate.`
      }`,
      url: "/resident",
    }),
  );

  return { ok: true };
}
