// How one row of the gate's entry log reads to a guard, shared by the gate
// screen's "Your last checks" and the shift log so the two always agree.
import { REASON_LABELS, type GateReason } from "@/lib/gate-check";
import { isInside } from "@/lib/overview";
import { formatHarareClockTime, harareIso } from "@/lib/time";
import { formatPassCode, relativeDay } from "@/lib/visitors";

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

// The same log as the manager reads it: across days, with the code and the
// guard, and with where each visitor is now.
export const VISIT_SELECT =
  "id, result, reason, time_in, exit_confirmed_at, visitor_name, visitor_phone, vehicle_plate, house:houses(label), pass:visitor_passes(pass_kind, code, visitor_name, visitor_phone, vehicle_plate, house:houses(label)), guard:profiles!entry_log_guard_id_fkey(full_name)";

export type VisitRow = Omit<GateLogRow, "pass"> & {
  pass: (NonNullable<GateLogRow["pass"]> & { code: string }) | null;
  guard: { full_name: string } | null;
};

export type VisitTone = "inside" | "gone" | "away";

export type VisitView = {
  id: string;
  name: string;
  phone: string | null;
  house: string;
  plate: string | null;
  /** Grouped for reading, e.g. "482 913". */
  code: string | null;
  guard: string;
  /** e.g. "2:06 PM", or "Yesterday, 2:06 PM". */
  time: string;
  tone: VisitTone;
  status: string;
  /** Anything worth knowing beyond the status itself. */
  detail: string | null;
};

function dayAndTime(timestamp: string, today: string): string {
  const day = harareIso(timestamp).slice(0, 10);
  const time = formatHarareClockTime(timestamp);
  return day === today ? time : `${relativeDay(day, today)}, ${time}`;
}

export function describeVisitRow(row: VisitRow, today: string): VisitView {
  const entry = describeGateLogRow(row);
  let tone: VisitTone = "gone";
  let status: string;
  let detail = entry.reason;

  if (!entry.allowed) {
    tone = "away";
    status = "Turned away";
  } else if (row.exit_confirmed_at) {
    const sameDay = harareIso(row.exit_confirmed_at).slice(0, 10) === harareIso(row.time_in).slice(0, 10);
    status = `Left ${sameDay ? formatHarareClockTime(row.exit_confirmed_at) : dayAndTime(row.exit_confirmed_at, today)}`;
    if (row.pass?.pass_kind === "exit") detail = "No arrival logged";
  } else if (isInside(row, today)) {
    tone = "inside";
    status = "Inside";
  } else {
    status = "Let in";
    detail = entry.manual ? "Agreed by phone" : row.pass ? "No exit logged" : null;
  }

  return {
    id: row.id,
    name: entry.name,
    phone: entry.phone,
    house: entry.house,
    plate: entry.plate,
    code: row.pass ? formatPassCode(row.pass.code) : null,
    guard: row.guard?.full_name ?? "Unknown guard",
    time: dayAndTime(row.time_in, today),
    tone,
    status,
    detail,
  };
}

// What the log's search box looks through.
export function matchesSearch(row: VisitRow, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  const squash = (text: string) => text.replace(/\s+/g, "");
  // Codes and plates get typed with or without the gap ("482 913").
  const spaced = [row.pass?.visitor_name ?? row.visitor_name, row.pass?.house?.label ?? row.house?.label, row.guard?.full_name];
  const packed = [row.pass?.code, row.pass?.vehicle_plate ?? row.vehicle_plate];
  return (
    spaced.some((text) => text?.toLowerCase().includes(needle)) ||
    packed.some((text) => text && squash(text).toLowerCase().includes(squash(needle)))
  );
}
