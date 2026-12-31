// When a visitor was expected, compared with when they came. Kept in one place
// so the gate, the manager's log and the resident's phone can never disagree
// about who is early or late. Nobody is ever expected to leave at a set time.
import { harareIso } from "@/lib/time";

// How long either side of the agreed times a guard may let someone in without
// asking. Traffic happens, and the guard still sees that they're early or late.
export const GRACE_MINUTES = 30;

export type Clock = { today: string; time: string };

// Minutes on Harare's own clock. Only good for comparing with each other.
export function wallMinutes(date: string, time: string): number {
  return Date.parse(`${date}T${time.slice(0, 5)}:00Z`) / 60_000;
}

function wallMinutesOf(timestamp: string): number {
  const [date, time] = harareIso(timestamp).split("T");
  return wallMinutes(date, time);
}

// "1 min", "40 min", "1 hour", "80 min", "3 hours".
export function lengthOfTime(minutes: number): string {
  const whole = Math.max(1, Math.floor(minutes));
  if (whole < 90 && whole !== 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}

export type Punctuality = { kind: "early" | "late"; minutes: number } | null;

function punctuality(arrived: number, from: number, until: number): Punctuality {
  if (arrived < from) return { kind: "early", minutes: from - arrived };
  if (arrived > until) return { kind: "late", minutes: arrived - until };
  return null;
}

type Plan = {
  pass_type: "one_visit" | "recurring";
  valid_from: string;
  arrival_time_start: string;
  arrival_time_end: string;
};

// The day and times this pass expects someone. For a repeat pass, that's
// today's visit.
export function arrivalWindow(pass: Plan, now: Clock): { from: number; until: number } {
  const day = pass.pass_type === "one_visit" ? pass.valid_from : now.today;
  return { from: wallMinutes(day, pass.arrival_time_start), until: wallMinutes(day, pass.arrival_time_end) };
}

// Someone at the gate now, with this pass.
export function arrivingNow(pass: Plan, now: Clock): Punctuality {
  const { from, until } = arrivalWindow(pass, now);
  return punctuality(wallMinutes(now.today, now.time), from, until);
}

export type LoggedVisit = { time_in: string; expected_from: string | null; expected_until: string | null };

// How a logged visit compared with the plan. Older visits have no plan.
export function arrivedWhen(visit: LoggedVisit): Punctuality {
  if (!visit.expected_from || !visit.expected_until) return null;
  return punctuality(
    wallMinutesOf(visit.time_in),
    wallMinutesOf(visit.expected_from),
    wallMinutesOf(visit.expected_until),
  );
}

export function describePunctuality(note: Punctuality): string | null {
  return note && `${lengthOfTime(note.minutes)} ${note.kind}`;
}
