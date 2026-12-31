// The numbers on the manager's overview, worked out from the gate's own log
// so nothing on the page is an estimate.
import { DUTY_SHIFTS, DUTY_SHIFT_KEYS, type DutyShiftKey } from "@/lib/duty-schedule";
import { addDays, formatTime12h, harareIso, harareWeekdayShort } from "@/lib/time";
import { relativeDay, type Now } from "@/lib/visitors";

export type GateEvent = {
  time_in: string;
  result: "allowed" | "denied";
  reason: string | null;
  exit_confirmed_at: string | null;
  /** A row that only records someone leaving. */
  exit_only: boolean;
  expected_out_at: string | null;
};

export type Period = "today" | "week" | "month";

export type ChartPoint = {
  /** Under the axis, e.g. "8 AM", "Fri" or "26 Dec". */
  label: string;
  /** In full, e.g. "8 AM to 10 AM" or "Fri 25 Dec". */
  title: string;
  /** null for hours that haven't happened yet. */
  arrivals: number | null;
  /** The days this point covers, for opening them in the log. */
  from: string;
  to: string;
};

export type PeriodSummary = {
  arrivals: number;
  turnedAway: number;
  wrongCodes: number;
  from: string;
  to: string;
  points: ChartPoint[];
};

export const MONTH_DAYS = 28;

// Someone came in. A standing exit pass with no arrival to match is logged
// as "allowed" too, but that row records a person leaving.
export function isArrival(event: Pick<GateEvent, "result" | "exit_only">): boolean {
  return event.result === "allowed" && !event.exit_only;
}

// Came in and hasn't been signed out. The same rule as the resident's own
// "Inside" list: with a leaving time, someone is inside until a guard signs
// them out, however overdue. Without one (older visits, and those agreed by
// phone) exits often went unlogged, so only today's and yesterday's count.
export function isInside(event: Omit<GateEvent, "reason">, today: string): boolean {
  return (
    isArrival(event) &&
    event.exit_confirmed_at === null &&
    (event.expected_out_at !== null || harareIso(event.time_in).slice(0, 10) >= addDays(today, -1))
  );
}

function dayAndMonth(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

function hourLabel(hour: number): string {
  return formatTime12h(`${String(hour % 24).padStart(2, "0")}:00`);
}

export function summarisePeriods(events: GateEvent[], now: Now): Record<Period, PeriodSummary> {
  const byDay = new Map<string, number>();
  const byTwoHours = new Array<number>(12).fill(0);
  const tally = events.map((event) => {
    const local = harareIso(event.time_in);
    const day = local.slice(0, 10);
    const arrived = isArrival(event);
    if (arrived) {
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
      if (day === now.today) byTwoHours[Math.floor(Number(local.slice(11, 13)) / 2)] += 1;
    }
    return { day, arrived, away: event.result === "denied", wrongCode: event.reason === "not_found" };
  });

  const summary = (from: string, points: ChartPoint[]): PeriodSummary => {
    const within = tally.filter((t) => t.day >= from && t.day <= now.today);
    return {
      arrivals: within.filter((t) => t.arrived).length,
      turnedAway: within.filter((t) => t.away).length,
      wrongCodes: within.filter((t) => t.away && t.wrongCode).length,
      from,
      to: now.today,
      points,
    };
  };

  const currentSlot = Math.floor(Number(now.time.slice(0, 2)) / 2);
  const weekStart = addDays(now.today, -6);
  const monthStart = addDays(now.today, -(MONTH_DAYS - 1));

  return {
    today: summary(
      now.today,
      byTwoHours.map((count, slot) => ({
        label: hourLabel(slot * 2),
        title: `${hourLabel(slot * 2)} to ${hourLabel(slot * 2 + 2)}`,
        arrivals: slot <= currentSlot ? count : null,
        from: now.today,
        to: now.today,
      })),
    ),
    week: summary(
      weekStart,
      Array.from({ length: 7 }, (_, i) => {
        const day = addDays(weekStart, i);
        return {
          label: harareWeekdayShort(day),
          title: relativeDay(day, now.today),
          arrivals: byDay.get(day) ?? 0,
          from: day,
          to: day,
        };
      }),
    ),
    month: summary(
      monthStart,
      Array.from({ length: MONTH_DAYS / 7 }, (_, week) => {
        const from = addDays(monthStart, week * 7);
        const to = addDays(from, 6);
        const days = Array.from({ length: 7 }, (_, i) => byDay.get(addDays(from, i)) ?? 0);
        return {
          label: dayAndMonth(to),
          title: `${dayAndMonth(from)} to ${dayAndMonth(to)}`,
          arrivals: days.reduce((a, b) => a + b, 0),
          from,
          to,
        };
      }),
    ),
  };
}

// The step between the chart's three grid lines, so the axis only ever
// shows round, whole numbers.
export function axisStep(highest: number): number {
  const needed = Math.max(1, highest / 3);
  const magnitude = 10 ** Math.floor(Math.log10(needed));
  const step = [1, 2, 5, 10].map((n) => n * magnitude).find((n) => n >= needed)!;
  return Math.max(1, step);
}

type Duty = { duty_date: string; shift: DutyShiftKey; status: "scheduled" | "cancelled" };

// How many of the coming shifts have nobody down for them. A shift stops
// counting once it has ended.
export function countUnassignedShifts(dates: string[], entries: Duty[], now: Now): number {
  const covered = new Set(entries.filter((e) => e.status === "scheduled").map((e) => `${e.duty_date}|${e.shift}`));
  return dates.reduce((total, date) => {
    const open = DUTY_SHIFT_KEYS.filter((shift) => {
      const over = date < now.today || (date === now.today && shift === "day" && now.time >= DUTY_SHIFTS.day.end);
      return !over && !covered.has(`${date}|${shift}`);
    });
    return total + open.length;
  }, 0);
}

// The next shift to begin after this moment.
export function nextShift(now: Now): { date: string; shift: DutyShiftKey } {
  if (now.time < DUTY_SHIFTS.day.start) return { date: now.today, shift: "day" };
  if (now.time < DUTY_SHIFTS.night.start) return { date: now.today, shift: "night" };
  return { date: addDays(now.today, 1), shift: "day" };
}
