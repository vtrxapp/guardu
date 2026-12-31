import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { computeDisplayStatus } from "@/lib/pass-status";
import { harareNowTime, harareToday } from "@/lib/time";
import { dueOut } from "@/lib/visit-times";
import {
  describeVisit,
  hasOpenVisit,
  overdueBy,
  sortVisitors,
  visitorGroup,
  type Now,
  type Visit,
  type VisitorGroup,
  type VisitorPass,
} from "@/lib/visitors";

export const PASS_COLUMNS =
  "id, code, visitor_name, visitor_phone, vehicle_plate, pass_type, pass_kind, status, linked_pass_id, valid_from, valid_until, arrival_time_start, arrival_time_end, recurring_days, visits:entry_log!entry_log_pass_id_fkey(id, time_in, exit_code, exit_confirmed_at, expected_out_at, extended_until)";

type PassRecord = Omit<VisitorPass, "display" | "visit"> & {
  status: string;
  visits: {
    id: string;
    time_in: string;
    exit_code: string | null;
    exit_confirmed_at: string | null;
    expected_out_at: string | null;
    extended_until: string | null;
  }[];
};

export function toVisitorPass(record: unknown, now: Now): VisitorPass {
  const { visits, status, ...pass } = record as PassRecord;
  const latest = visits[0];
  const visit: Visit | null = latest
    ? {
        id: latest.id,
        timeIn: latest.time_in,
        exitCode: latest.exit_code,
        exitConfirmedAt: latest.exit_confirmed_at,
        dueOutAt: dueOut(latest),
      }
    : null;
  return { ...pass, display: computeDisplayStatus({ ...pass, status }, now.today), visit };
}

// Everything a visitor row shows, worked out on the server so the list
// never disagrees with the server about what time it is.
export type VisitorRow = {
  id: string;
  name: string;
  code: string;
  plate: string | null;
  kind: "entry" | "exit";
  group: VisitorGroup;
  display: VisitorPass["display"];
  when: string;
  /** How long they've stayed past their leaving time, e.g. "40 min". */
  overdue: string | null;
  exitCode: string | null;
  canGetExitCode: boolean;
};

export const loadVisitors = cache(async function loadVisitors(residentId: string) {
  const now: Now = { today: harareToday(), time: harareNowTime() };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("visitor_passes")
    .select(PASS_COLUMNS)
    .eq("resident_id", residentId)
    // Only the latest visit someone was let in for matters here.
    .eq("visits.result", "allowed")
    .order("time_in", { referencedTable: "visits", ascending: false })
    .limit(1, { referencedTable: "visits" })
    .order("valid_from", { ascending: false });

  if (error) {
    // Better the error screen than telling a resident they have no visitors.
    console.error("Failed to load a resident's visitors", error);
    throw new Error("Could not load your visitors.");
  }

  const passes = (data ?? []).map((record) => toVisitorPass(record, now));
  const groups = { expected: [], inside: [], past: [] } as Record<VisitorGroup, VisitorPass[]>;
  for (const pass of passes) groups[visitorGroup(pass, now)].push(pass);
  for (const group of ["expected", "inside", "past"] as const) {
    groups[group] = sortVisitors(groups[group], group, now);
  }

  const toRow = (pass: VisitorPass, group: VisitorGroup): VisitorRow => ({
    id: pass.id,
    name: pass.visitor_name,
    code: pass.code,
    plate: pass.vehicle_plate,
    kind: pass.pass_kind,
    group,
    display: pass.display,
    when: describeVisit(pass, now),
    overdue: overdueBy(pass, now),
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
