import { describe, expect, test } from "vitest";
import { axisStep, countUnassignedShifts, isInside, nextShift, summarisePeriods, type GateEvent } from "@/lib/overview";

const now = { today: "2026-12-26", time: "14:30" };

const event = (over: Partial<GateEvent>): GateEvent => ({
  time_in: "2026-12-26T08:00:00Z", // 10 AM in Harare
  result: "allowed",
  reason: null,
  exit_confirmed_at: null,
  exit_only: false,
  expected_out_at: null,
  ...over,
});

describe("isInside", () => {
  test("arrived today or yesterday and not logged out", () => {
    expect(isInside(event({}), now.today)).toBe(true);
    expect(isInside(event({ time_in: "2026-12-25T06:00:00Z" }), now.today)).toBe(true);
  });

  test("not once logged out, turned away, long ago, or never trackable", () => {
    expect(isInside(event({ exit_confirmed_at: "2026-12-26T09:00:00Z" }), now.today)).toBe(false);
    expect(isInside(event({ result: "denied" }), now.today)).toBe(false);
    expect(isInside(event({ time_in: "2026-12-24T06:00:00Z" }), now.today)).toBe(false);
    expect(isInside(event({ exit_only: true }), now.today)).toBe(false);
  });

  test("anyone with a leaving time stays inside until signed out", () => {
    const overdue = { time_in: "2026-12-20T06:00:00Z", expected_out_at: "2026-12-20T10:00:00Z" };
    expect(isInside(event(overdue), now.today)).toBe(true);
    expect(isInside(event({ ...overdue, exit_confirmed_at: "2026-12-21T10:00:00Z" }), now.today)).toBe(false);
  });

  test("yesterday starts at midnight in Harare, not in UTC", () => {
    expect(isInside(event({ time_in: "2026-12-24T22:00:00Z" }), now.today)).toBe(true);
    expect(isInside(event({ time_in: "2026-12-24T21:59:00Z" }), now.today)).toBe(false);
  });
});

describe("summarisePeriods", () => {
  const summary = summarisePeriods(
    [
      event({}),
      event({ time_in: "2026-12-26T09:59:00Z" }),
      event({}), // let in after a phone call
      event({ exit_only: true, exit_confirmed_at: "2026-12-26T08:00:00Z" }), // someone leaving
      event({ result: "denied", reason: "not_found" }),
      event({ result: "denied", reason: "expired" }),
      event({ time_in: "2026-12-20T10:00:00Z" }),
      event({ time_in: "2026-12-19T10:00:00Z" }),
      event({ time_in: "2026-11-29T10:00:00Z" }),
      event({ time_in: "2026-11-28T10:00:00Z" }),
    ],
    now,
  );

  test("counts arrivals, not people leaving", () => {
    expect(summary.today.arrivals).toBe(3);
    expect(summary.week.arrivals).toBe(4);
    expect(summary.month.arrivals).toBe(6);
  });

  test("counts who was turned away and why", () => {
    expect(summary.today).toMatchObject({ turnedAway: 2, wrongCodes: 1 });
  });

  test("today runs in two-hour steps and stops at the present", () => {
    const { points } = summary.today;
    expect(points).toHaveLength(12);
    expect(points[5]).toMatchObject({ label: "10 AM", title: "10 AM to 12 PM", arrivals: 3 });
    expect(points[7].arrivals).toBe(0); // 2 PM, happening now
    expect(points[8].arrivals).toBeNull(); // 4 PM, not yet
    expect(points[11].title).toBe("10 PM to 12 AM");
  });

  test("a week is seven days ending today", () => {
    expect(summary.week.points.map((p) => p.label)).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(summary.week.points[0]).toMatchObject({ from: "2026-12-20", arrivals: 1 });
    expect(summary.week.points[6]).toMatchObject({ title: "Today", arrivals: 3 });
  });

  test("four weeks are seven days each and add up to the total", () => {
    const { points, arrivals } = summary.month;
    expect(points.map((p) => p.label)).toEqual(["5 Dec", "12 Dec", "19 Dec", "26 Dec"]);
    expect(points[0]).toMatchObject({ from: "2026-11-29", to: "2026-12-05", arrivals: 1 });
    expect(points.reduce((sum, p) => sum + p.arrivals!, 0)).toBe(arrivals);
  });
});

test("axis steps are round and always fit the highest value", () => {
  expect([0, 1, 3, 4, 7, 16, 52, 276, 1000].map(axisStep)).toEqual([1, 1, 1, 2, 5, 10, 20, 100, 500]);
});

describe("duty cover", () => {
  const dates = ["2026-12-26", "2026-12-27"];
  const on = (duty_date: string, shift: "day" | "night", status: "scheduled" | "cancelled" = "scheduled") => ({
    duty_date,
    shift,
    status,
  });

  test("a cancelled guard leaves the shift open", () => {
    expect(countUnassignedShifts(dates, [], now)).toBe(4);
    expect(countUnassignedShifts(dates, [on("2026-12-26", "day"), on("2026-12-26", "night", "cancelled")], now)).toBe(3);
  });

  test("two guards on one shift still only cover that shift", () => {
    expect(countUnassignedShifts(dates, [on("2026-12-27", "day"), on("2026-12-27", "day")], now)).toBe(3);
  });

  test("today's day shift stops counting once it is over", () => {
    expect(countUnassignedShifts(dates, [], { ...now, time: "18:00" })).toBe(3);
  });

  test("finds the next shift to start", () => {
    expect(nextShift({ ...now, time: "05:59" })).toEqual({ date: "2026-12-26", shift: "day" });
    expect(nextShift(now)).toEqual({ date: "2026-12-26", shift: "night" });
    expect(nextShift({ ...now, time: "18:00" })).toEqual({ date: "2026-12-27", shift: "day" });
  });
});
