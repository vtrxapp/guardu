// How one row of the gate's entry log reads to a guard, shared by the gate
// screen's "Your last checks" and the shift log so the two always agree.
import { REASON_LABELS, type GateReason } from "@/lib/gate-check";
import { isArrival, isInside } from "@/lib/overview";
import { formatHarareClockTime, harareIso } from "@/lib/time";
import { arrivedWhen, describePunctuality } from "@/lib/visit-times";
import { formatPassCode, relativeDay } from "@/lib/visitors";

export const GATE_LOG_SELECT =
  "id, result, reason, time_in, exit_confirmed_at, exit_only, exit_how, expected_from, expected_until, visitor_name, visitor_phone, vehicle_plate, house:houses(label), pass:visitor_passes(pass_kind, visitor_name, visitor_phone, vehicle_plate, house:houses(label))";

export type GateLogRow = {
  id: string;
  result: "allowed" | "denied";
  reason: string | null;
  time_in: string;
  exit_confirmed_at: string | null;
  /** Records only someone leaving, with no arrival to match. */
  exit_only: boolean;
  /** Exit code checked, signed out by a guard without one, or the resident said so. */
  exit_how: "code" | "guard" | "resident" | null;
  expected_from: string | null;
  expected_until: string | null;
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
  } else if (row.exit_only) {
    // A standing exit pass with no arrival to match it to: the row records
    // the person leaving, so its time_in was never an arrival.
    outcome = `Left at ${time}`;
  } else if (row.exit_confirmed_at) {
    outcome = `In at ${time}, left at ${formatHarareClockTime(row.exit_confirmed_at)}`;
    if (row.exit_how === "resident") outcome += ", says the resident";
  } else {
    outcome = `In at ${time}`;
  }
  const note = allowed && !row.exit_only ? describePunctuality(arrivedWhen(row)) : null;
  if (note && !row.exit_confirmed_at) outcome += `, ${note}`;

  // The visit's own copy comes first: it says who came and where to on the
  // day, whatever has happened to the pass or the household since.
  return {
    id: row.id,
    name: row.visitor_name ?? row.pass?.visitor_name ?? "Unknown code",
    house: row.house?.label ?? row.pass?.house?.label ?? "No house",
    phone: row.visitor_phone ?? row.pass?.visitor_phone ?? null,
    plate: row.vehicle_plate ?? row.pass?.vehicle_plate ?? null,
    allowed,
    manual,
    outcome,
    reason: allowed || !row.reason ? null : (REASON_LABELS[row.reason as GateReason] ?? row.reason),
  };
}

// The same log as the manager reads it: across days, with the code and the
// guard, and with where each visitor is now.
export const VISIT_SELECT =
  "id, result, reason, time_in, exit_confirmed_at, exit_only, exit_how, expected_from, expected_until, visitor_name, visitor_phone, vehicle_plate, house:houses(label), pass:visitor_passes(pass_kind, code, visitor_name, visitor_phone, vehicle_plate, house:houses(label)), guard:profiles!entry_log_guard_id_fkey(full_name)";

export type VisitRow = Omit<GateLogRow, "pass"> & {
  pass: (NonNullable<GateLogRow["pass"]> & { code: string }) | null;
  guard: { full_name: string } | null;
};

export type VisitTone = "inside" | "gone" | "away";

/** When something happened at the gate. */
export type VisitMoment = {
  /** e.g. "2:06 PM". */
  time: string;
  /** e.g. "Yesterday", when it wasn't the day the visit is listed under. */
  day: string | null;
};

export type VisitView = {
  id: string;
  /** The day of the last thing that happened, e.g. "Today". The log is grouped by it. */
  day: string;
  /** When they came to the gate. Missing if only their leaving was logged. */
  arrived: VisitMoment | null;
  left: VisitMoment | null;
  name: string;
  phone: string | null;
  house: string;
  plate: string | null;
  /** Grouped for reading, e.g. "482 913". */
  code: string | null;
  guard: string;
  /** When the visit was logged, e.g. "2:06 PM", or "Yesterday, 2:06 PM". */
  time: string;
  /** They came in, whether or not they have left since. */
  letIn: boolean;
  /** When they were expected to arrive, e.g. "10 AM to 2 PM". */
  expected: string | null;
  /** e.g. "20 min early". */
  punctuality: string | null;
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

// The database keeps time to a millionth of a second and a Date only to a
// thousandth, so what's left over is compared as written: it's always in the
// same form. Sorting has to agree with the database about which came first.
function laterFirst(a: string, b: string): number {
  return Date.parse(b) - Date.parse(a) || (a < b ? 1 : a > b ? -1 : 0);
}

// The last thing that happened: they left, or if not, they came.
export function lastActivity(row: Pick<GateLogRow, "time_in" | "exit_confirmed_at">): string {
  const { time_in, exit_confirmed_at } = row;
  return exit_confirmed_at && laterFirst(exit_confirmed_at, time_in) < 0 ? exit_confirmed_at : time_in;
}

type Dated = Pick<GateLogRow, "id" | "time_in" | "exit_confirmed_at">;

// Sorts the log so that whatever happened most recently is at the top.
export function latestFirst(a: Dated, b: Dated): number {
  return laterFirst(lastActivity(a), lastActivity(b)) || a.id.localeCompare(b.id);
}

function expectedTimes(row: Pick<GateLogRow, "expected_from" | "expected_until">): string | null {
  if (!row.expected_from || !row.expected_until) return null;
  return `${formatHarareClockTime(row.expected_from)} to ${formatHarareClockTime(row.expected_until)}`;
}

const HOW_THEY_LEFT = { code: null, guard: "Signed out without a code", resident: "The resident said they'd left" };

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
    detail = row.exit_only ? "No arrival logged" : row.exit_how && HOW_THEY_LEFT[row.exit_how];
  } else if (isInside(row, today)) {
    tone = "inside";
    status = "Inside";
    detail = entry.manual ? "Agreed by phone" : null;
  } else {
    status = "No exit logged";
    detail = entry.manual ? "Agreed by phone" : null;
  }

  const listedUnder = harareIso(lastActivity(row)).slice(0, 10);
  const moment = (timestamp: string): VisitMoment => {
    const day = harareIso(timestamp).slice(0, 10);
    return { time: formatHarareClockTime(timestamp), day: day === listedUnder ? null : relativeDay(day, today) };
  };

  return {
    id: row.id,
    day: relativeDay(listedUnder, today),
    arrived: row.exit_only ? null : moment(row.time_in),
    left: row.exit_confirmed_at ? moment(row.exit_confirmed_at) : null,
    name: entry.name,
    phone: entry.phone,
    house: entry.house,
    plate: entry.plate,
    code: row.pass ? formatPassCode(row.pass.code) : null,
    guard: row.guard?.full_name ?? "Unknown guard",
    time: dayAndTime(row.time_in, today),
    letIn: isArrival(row),
    expected: entry.allowed ? expectedTimes(row) : null,
    punctuality: entry.allowed && !row.exit_only ? describePunctuality(arrivedWhen(row)) : null,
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
  const spaced = [row.visitor_name ?? row.pass?.visitor_name, row.house?.label ?? row.pass?.house?.label, row.guard?.full_name];
  const packed = [row.pass?.code, row.vehicle_plate ?? row.pass?.vehicle_plate];
  return (
    spaced.some((text) => text?.toLowerCase().includes(needle)) ||
    packed.some((text) => text && squash(text).toLowerCase().includes(squash(needle)))
  );
}
