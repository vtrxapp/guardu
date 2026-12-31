// When a visit is meant to start and end, compared with when it did. Kept in
// one place so the gate, the resident's phone and the manager's log can never
// disagree about who is early, late or overdue.
import { harareIso } from "@/lib/time";

// How long before the agreed time a guard may let someone in without asking,
// and how long after it they start to count as late.
export const GRACE_MINUTES = 30;

// A pass this long within one day ("all day") isn't for any particular time,
// so nobody is early or late for it.
const ALL_DAY_MINUTES = 8 * 60;

export type Clock = { today: string; time: string };

// Minutes on Harare's own clock. Only good for comparing with each other.
export function wallMinutes(date: string, time: string): number {
  return Date.parse(`${date}T${time.slice(0, 5)}:00Z`) / 60_000;
}

function wallMinutesOf(timestamp: string): number {
  const [date, time] = harareIso(timestamp).split("T");
  return wallMinutes(date, time);
}

// "1 min", "40 min", "1 hour", "80 min", "3 hours", "2 days".
export function lengthOfTime(minutes: number): string {
  const whole = Math.max(1, Math.floor(minutes));
  if (whole < 90 && whole !== 60) return `${whole} min`;
  const [amount, unit] = whole < 48 * 60 ? [Math.floor(whole / 60), "hour"] : [Math.floor(whole / 1440), "day"];
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

export type Punctuality = { kind: "early" | "late"; minutes: number } | null;

function punctuality(arrived: number, expected: number, until: number): Punctuality {
  const early = expected - arrived;
  if (early > 0) return { kind: "early", minutes: early };
  const sameDay = Math.floor(expected / 1440) === Math.floor(until / 1440);
  const allDay = sameDay && until - expected >= ALL_DAY_MINUTES;
  if (-early > GRACE_MINUTES && !allDay) return { kind: "late", minutes: -early };
  return null;
}

type Plan = {
  pass_type: "one_visit" | "recurring";
  valid_from: string;
  valid_until: string;
  arrival_time_start: string;
  arrival_time_end: string;
};

// The day and time this pass runs from and to. For a repeat pass, that's
// today's visit.
export function passSpan(pass: Plan, now: Clock): { start: number; end: number } {
  const oneOff = pass.pass_type === "one_visit";
  return {
    start: wallMinutes(oneOff ? pass.valid_from : now.today, pass.arrival_time_start),
    end: wallMinutes(oneOff ? pass.valid_until : now.today, pass.arrival_time_end),
  };
}

// Someone at the gate now, with this pass.
export function arrivingNow(pass: Plan, now: Clock): Punctuality {
  const { start, end } = passSpan(pass, now);
  return punctuality(wallMinutes(now.today, now.time), start, end);
}

export type LoggedVisit = {
  time_in: string;
  exit_confirmed_at: string | null;
  expected_in_at: string | null;
  expected_out_at: string | null;
  extended_until: string | null;
};

// How a logged visit compared with the plan. Older visits have no plan.
export function arrivedWhen(visit: LoggedVisit): Punctuality {
  if (!visit.expected_in_at || !visit.expected_out_at) return null;
  return punctuality(
    wallMinutesOf(visit.time_in),
    wallMinutesOf(visit.expected_in_at),
    wallMinutesOf(visit.expected_out_at),
  );
}

export function describePunctuality(note: Punctuality): string | null {
  return note && `${lengthOfTime(note.minutes)} ${note.kind}`;
}

// When they're due to have left: the plan, unless the resident extended it.
export function dueOut(visit: Pick<LoggedVisit, "expected_out_at" | "extended_until">): string | null {
  return visit.extended_until ?? visit.expected_out_at;
}

// How many minutes someone still inside has stayed past their leaving time,
// or 0 if they haven't.
export function minutesOverdue(visit: Omit<LoggedVisit, "time_in" | "expected_in_at">, now: Clock): number {
  const due = dueOut(visit);
  if (visit.exit_confirmed_at || !due) return 0;
  return Math.max(0, wallMinutes(now.today, now.time) - wallMinutesOf(due));
}
