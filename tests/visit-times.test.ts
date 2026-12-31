import { describe, expect, test } from "vitest";
import {
  arrivedWhen,
  arrivingNow,
  describePunctuality,
  dueOut,
  lengthOfTime,
  minutesOverdue,
} from "@/lib/visit-times";

const pass = {
  pass_type: "one_visit" as const,
  valid_from: "2027-01-05",
  valid_until: "2027-01-05",
  arrival_time_start: "10:00:00",
  arrival_time_end: "14:00:00",
};
const at = (time: string, today = "2027-01-05") => ({ today, time });
const note = (time: string, p: Parameters<typeof arrivingNow>[0] = pass) => describePunctuality(arrivingNow(p, at(time)));

test("lengths read the way people say them", () => {
  expect([1, 40, 60, 89, 90, 119, 180, 2879, 2880, 10_000].map(lengthOfTime)).toEqual([
    "1 min",
    "40 min",
    "1 hour",
    "89 min",
    "1 hour",
    "1 hour",
    "3 hours",
    "47 hours",
    "2 days",
    "6 days",
  ]);
});

describe("early and late", () => {
  test("early from the first minute, late only after half an hour", () => {
    expect(note("09:40")).toBe("20 min early");
    expect(note("10:00")).toBeNull();
    expect(note("10:30")).toBeNull();
    expect(note("10:31")).toBe("31 min late");
    expect(note("12:00")).toBe("2 hours late");
  });

  test("nobody is late for an all-day pass", () => {
    const allDay = { ...pass, arrival_time_start: "08:00", arrival_time_end: "18:00" };
    expect(note("15:00", allDay)).toBeNull();
    expect(note("07:45", allDay)).toBe("15 min early");
  });

  test("an overnight guest can be late, and a repeat pass goes by today", () => {
    const overnight = { ...pass, valid_until: "2027-01-06", arrival_time_start: "18:00", arrival_time_end: "10:00" };
    expect(note("20:00", overnight)).toBe("2 hours late");
    const weekly = { ...pass, pass_type: "recurring" as const, valid_from: "2026-01-01", valid_until: "2027-12-31" };
    expect(note("11:00", weekly)).toBe("1 hour late");
  });

  test("the log agrees with the gate, even after an extension", () => {
    const visit = {
      time_in: "2027-01-05T08:45:30Z",
      exit_confirmed_at: null,
      expected_in_at: "2027-01-05T08:00:00Z",
      expected_out_at: "2027-01-05T12:00:00Z",
      extended_until: "2027-01-05T20:00:00Z",
    };
    expect(describePunctuality(arrivedWhen(visit))).toBe("45 min late");
    expect(arrivedWhen({ ...visit, expected_in_at: null })).toBeNull();
    expect(dueOut(visit)).toBe(visit.extended_until);
  });
});

test("overdue counts from the leaving time or its extension, and stops at the gate", () => {
  const visit = { exit_confirmed_at: null, expected_out_at: "2027-01-05T12:00:00Z", extended_until: null };
  expect(minutesOverdue(visit, at("14:00"))).toBe(0);
  expect(minutesOverdue(visit, at("14:40"))).toBe(40);
  expect(minutesOverdue(visit, at("00:10", "2027-01-06"))).toBe(610);
  expect(minutesOverdue({ ...visit, extended_until: "2027-01-05T16:00:00Z" }, at("14:40"))).toBe(0);
  expect(minutesOverdue({ ...visit, exit_confirmed_at: "2027-01-05T12:30:00Z" }, at("14:40"))).toBe(0);
  expect(minutesOverdue({ ...visit, expected_out_at: null }, at("14:40"))).toBe(0);
});
