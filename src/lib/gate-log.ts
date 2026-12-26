// How one row of the gate's entry log reads to a guard, shared by the gate
// screen's "Your last checks" and the shift log so the two always agree.
import { REASON_LABELS, type GateReason } from "@/lib/gate-check";
import { formatHarareClockTime } from "@/lib/time";

export const GATE_LOG_SELECT =
  "id, result, reason, time_in, exit_confirmed_at, visitor_name, visitor_phone, vehicle_plate, house:houses(label), pass:visitor_passes(pass_kind, visitor_name, visitor_phone, vehicle_plate, house:houses(label))";

export type GateLogRow = {
  id: string;
  result: "allowed" | "denied";
  reason: string | null;
  time_in: string;
  exit_confirmed_at: string | null;
  visitor_name: string | null;
  visitor_phone: string | null;
  vehicle_plate: string | null;
  house: { label: string } | null;
  pass: {
    pass_kind: "entry" | "exit";
    visitor_name: string;
    visitor_phone: string | null;
    vehicle_plate: string | null;
    house: { label: string } | null;
  } | null;
};

export type GateLogEntry = {
  id: string;
  name: string;
  house: string;
  phone: string | null;
  plate: string | null;
  allowed: boolean;
  /** Logged by the guard after phoning the resident, with no code involved. */
  manual: boolean;
  /** What happened and when, e.g. "In at 11:20 AM". */
  outcome: string;
  /** Why they were turned away, when they were. */
  reason: string | null;
};

export function describeGateLogRow(row: GateLogRow): GateLogEntry {
  const manual = !row.pass && row.visitor_name != null;
  const allowed = row.result === "allowed";
  const time = formatHarareClockTime(row.time_in);

  let outcome: string;
  if (!allowed) {
    outcome = `Turned away, ${time}`;
  } else if (row.pass?.pass_kind === "exit") {
    // A standing exit pass with no arrival to match it to: the row records
    // the person leaving, so its time_in was never an arrival.
    outcome = `Left at ${time}`;
  } else if (row.exit_confirmed_at) {
    outcome = `In at ${time}, left at ${formatHarareClockTime(row.exit_confirmed_at)}`;
  } else {
    outcome = `In at ${time}`;
  }

  return {
    id: row.id,
    name: row.pass?.visitor_name ?? row.visitor_name ?? "Unknown code",
    house: row.pass?.house?.label ?? row.house?.label ?? "No house",
    phone: row.pass?.visitor_phone ?? row.visitor_phone,
    plate: row.pass?.vehicle_plate ?? row.vehicle_plate,
    allowed,
    manual,
    outcome,
    reason: allowed || !row.reason ? null : (REASON_LABELS[row.reason as GateReason] ?? row.reason),
  };
}
