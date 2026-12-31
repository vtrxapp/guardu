import { describe, expect, test } from "vitest";
import { arrivedWhen, arrivingNow, describePunctuality, lengthOfTime } from "@/lib/visit-times";

const pass = {
  pass_type: "one_visit" as const,
  valid_from: "2027-01-05",
  arrival_time_start: "14:00:00",
  arrival_time_end: "15:00:00",
};
const note = (time: string, p: Parameters<typeof arrivingNow>[0] = pass, today = "2027-01-05") =>
  describePunctuality(arrivingNow(p, { today, time }));

test("lengths read the way people say them", () => {
  expect([1, 40, 60, 89, 90, 119, 180].map(lengthOfTime)).toEqual([
    "1 min",
    "40 min",
    "1 hour",
    "89 min",
    "1 hour",
    "1 hour",
    "3 hours",
  ]);
});

describe("early and late", () => {
  test("anywhere inside the time frame is on time", () => {
    expect(note("13:40")).toBe("20 min early");
    for (const time of ["14:00", "14:50", "15:00"]) expect(note(time), time).toBeNull();
    expect(note("15:01")).toBe("1 min late");
  });

  test("counts across midnight, and a repeat pass goes by today", () => {
    expect(note("23:50", { ...pass, valid_from: "2027-01-06", arrival_time_start: "00:10" })).toBe("20 min early");
    expect(note("15:20", { ...pass, pass_type: "recurring", valid_from: "2026-01-01" })).toBe("20 min late");
  });

  test("the log agrees with the gate", () => {
    const visit = {
      time_in: "2027-01-05T13:10:30Z",
      expected_from: "2027-01-05T12:00:00Z",
      expected_until: "2027-01-05T13:00:00Z",
    };
    expect(describePunctuality(arrivedWhen(visit))).toBe("10 min late");
    expect(arrivedWhen({ ...visit, expected_from: null })).toBeNull();
  });
});
