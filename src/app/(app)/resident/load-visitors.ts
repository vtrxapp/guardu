import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { computeDisplayStatus } from "@/lib/pass-status";
import { harareDateOf, harareNowTime, harareToday } from "@/lib/time";
import {
  describeVisit,
  hasOpenVisit,
  nextVisitDate,
  sortVisitors,
  visitorGroup,
  type Now,
  type Visit,
  type VisitorGroup,
  type VisitorPass,
} from "@/lib/visitors";

export const PASS_COLUMNS =
  "id, code, visitor_name, visitor_phone, vehicle_plate, pass_type, pass_kind, status, linked_pass_id, valid_from, valid_until, arrival_time_start, arrival_time_end, recurring_days, visits:entry_log!entry_log_pass_id_fkey(id, time_in, exit_code, exit_confirmed_at, expected_from)";

type PassRecord = Omit<VisitorPass, "display" | "visit"> & {
  status: string;
  visits: {
    id: string;
    time_in: string;
    exit_code: string | null;
    exit_confirmed_at: string | null;
    expected_from: string | null;
  }[];
};

function toVisit(record: PassRecord["visits"][number]): Visit {
  return {
    id: record.id,
    timeIn: record.time_in,
    exitCode: record.exit_code,
    exitConfirmedAt: record.exit_confirmed_at,
    expectedFrom: record.expected_from,
  };
}

export function toVisitorPass(record: unknown, now: Now): VisitorPass {
  const { visits, status, ...pass } = record as PassRecord;
  const visit = visits[0] ? toVisit(visits[0]) : null;
  const display = computeDisplayStatus({ ...pass, status }, now.today);
  // Just after midnight the gate still takes a code that was due late last night.
  const stillWorks = display === "expired" && nextVisitDate(pass, now) !== null;
  return { ...pass, display: stillWorks ? "active" : display, visit };
}

export const PHONE_VISIT_COLUMNS =
  "id, visitor_name, visitor_phone, vehicle_plate, time_in, exit_code, exit_confirmed_at, expected_from";

type PhoneVisitRecord = PassRecord["visits"][number] & {
  visitor_name: string | null;
  visitor_phone: string | null;
  vehicle_plate: string | null;
};

// Someone the resident said yes to when the guard phoned. They never had a
// pass, so they're described as a one-time visitor who has already come in.
export function toPhoneVisitor(record: unknown): VisitorPass {
  const visit = record as PhoneVisitRecord;
  const day = harareDateOf(visit.time_in);
  return {
    id: visit.id,
    code: "",
    visitor_name: visit.visitor_name ?? "Visitor",
    visitor_phone: visit.visitor_phone ?? "",
    vehicle_plate: visit.vehicle_plate,
    pass_type: "one_visit",
    pass_kind: "entry",
    linked_pass_id: null,
    valid_from: day,
    valid_until: day,
    arrival_time_start: "00:00",
    arrival_time_end: "23:59",
    recurring_days: null,
    display: "used",
    visit: toVisit(visit),
    byPhone: true,
  };
}

export function visitorHref(pass: VisitorPass): string {
  return `/resident/${pass.byPhone ? "visits" : "passes"}/${pass.id}`;
}

// Everything a visitor row shows, worked out on the server so the list
// never disagrees with the server about what time it is.
export type VisitorRow = {
  id: string;
  href: string;
  name: string;
  code: string;
  plate: string | null;
  kind: "entry" | "exit";
  group: VisitorGroup;
  display: VisitorPass["display"];
  when: string;
  exitCode: string | null;
  canGetExitCode: boolean;
};

export const loadVisitors = cache(async function loadVisitors(residentId: string) {
  const now: Now = { today: harareToday(), time: harareNowTime() };
  const supabase = await createClient();
  const [{ data, error: passError }, { data: phoneVisits, error: phoneError }] = await Promise.all([
    supabase
      .from("visitor_passes")
      .select(PASS_COLUMNS)
      .eq("resident_id", residentId)
      // Only the latest visit someone was let in for matters here.
      .eq("visits.result", "allowed")
      .order("time_in", { referencedTable: "visits", ascending: false })
      .limit(1, { referencedTable: "visits" })
      .order("valid_from", { ascending: false }),
    supabase
      .from("entry_log")
      .select(PHONE_VISIT_COLUMNS)
      .eq("approved_by", residentId)
      .is("pass_id", null)
      .eq("result", "allowed")
      .order("time_in", { ascending: false }),
  ]);

  const error = passError ?? phoneError;
  if (error) {
    // Better the error screen than telling a resident they have no visitors.
    console.error("Failed to load a resident's visitors", error);
    throw new Error("Could not load your visitors.");
  }

  const passes = (data ?? []).map((record) => toVisitorPass(record, now));
  const groups = { expected: [], inside: [], past: [] } as Record<VisitorGroup, VisitorPass[]>;
  for (const pass of [...passes, ...(phoneVisits ?? []).map(toPhoneVisitor)]) groups[visitorGroup(pass, now)].push(pass);
  for (const group of ["expected", "inside", "past"] as const) {
    groups[group] = sortVisitors(groups[group], group, now);
  }

  const toRow = (pass: VisitorPass, group: VisitorGroup): VisitorRow => ({
    id: pass.id,
    href: visitorHref(pass),
    name: pass.visitor_name,
    code: pass.code,
    plate: pass.vehicle_plate,
    kind: pass.pass_kind,
    group,
    display: pass.display,
    when: describeVisit(pass, now),
    exitCode: pass.visit?.exitCode ?? null,
    canGetExitCode: hasOpenVisit(pass),
  });

  return {
    now,
    passes,
    groups,
    rows: (["inside", "expected", "past"] as const).flatMap((group) => groups[group].map((p) => toRow(p, group))),
  };
});
