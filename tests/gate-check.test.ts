import { describe, expect, test } from "vitest";
import { evaluatePassValidity, type PassForGateCheck } from "@/lib/gate-check";

const NOW = { today: "2026-06-10", time: "10:00", isoDow: 3 }; // a Wednesday

function onePass(overrides: Partial<PassForGateCheck> = {}): PassForGateCheck {
  return {
    pass_kind: "entry",
    status: "active",
    pass_type: "one_visit",
    valid_from: "2026-06-10",
    valid_until: "2026-06-10",
    arrival_time_start: "08:00",
    arrival_time_end: "18:00",
    recurring_days: null,
    ...overrides,
  };
}

describe("evaluatePassValidity", () => {
  test("no pass at all is not found", () => {
    expect(evaluatePassValidity(null, false, NOW)).toEqual({ ok: false, reason: "not_found" });
  });

  test("an exit code never lets anyone in, even inside its window", () => {
    expect(evaluatePassValidity(onePass({ pass_kind: "exit" }), false, NOW)).toEqual({
      ok: false,
      reason: "wrong_direction",
    });
  });

  test("an exit code is accepted when checking someone out, and an entry code is not", () => {
    expect(evaluatePassValidity(onePass({ pass_kind: "exit" }), false, NOW, "exit")).toEqual({ ok: true });
    expect(evaluatePassValidity(onePass(), false, NOW, "exit")).toEqual({ ok: false, reason: "wrong_direction" });
  });

  test("a cancelled pass is denied as cancelled, even inside its window", () => {
    expect(evaluatePassValidity(onePass({ status: "cancelled" }), false, NOW)).toEqual({
      ok: false,
      reason: "cancelled",
    });
  });

  test("a used pass is denied as used, even inside its window", () => {
    expect(evaluatePassValidity(onePass({ status: "used" }), false, NOW)).toEqual({
      ok: false,
      reason: "used",
    });
  });

  test("a blocked visitor is denied as blocked, even with a valid pass", () => {
    expect(evaluatePassValidity(onePass(), true, NOW)).toEqual({ ok: false, reason: "blocked" });
  });

  test("a pass whose date has not started yet is not yet valid", () => {
    const pass = onePass({ valid_from: "2026-06-11", valid_until: "2026-06-11" });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: false, reason: "not_yet_valid" });
  });

  test("a pass whose date has passed is expired", () => {
    const pass = onePass({ valid_from: "2026-06-09", valid_until: "2026-06-09" });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: false, reason: "expired" });
  });

  test("arriving before the window opens is not yet valid", () => {
    const pass = onePass({ arrival_time_start: "11:00", arrival_time_end: "18:00" });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: false, reason: "not_yet_valid" });
  });

  test("up to half an hour early is fine, any earlier isn't", () => {
    const pass = onePass({ arrival_time_start: "10:30", arrival_time_end: "18:00" });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: true });
    expect(evaluatePassValidity(pass, false, { ...NOW, time: "09:59" })).toEqual({ ok: false, reason: "not_yet_valid" });
  });

  test("early still counts just before midnight", () => {
    const pass = onePass({ valid_from: "2026-06-11", valid_until: "2026-06-11", arrival_time_start: "00:10" });
    expect(evaluatePassValidity(pass, false, { ...NOW, time: "23:45" })).toEqual({ ok: true });
  });

  test("an overnight stay works from its first evening to its last morning", () => {
    const pass = onePass({ valid_until: "2026-06-11", arrival_time_start: "18:00", arrival_time_end: "09:00" });
    const on = (today: string, time: string) => evaluatePassValidity(pass, false, { today, time, isoDow: 3 });
    expect(on("2026-06-10", "10:00")).toEqual({ ok: false, reason: "not_yet_valid" });
    expect(on("2026-06-10", "23:00")).toEqual({ ok: true });
    expect(on("2026-06-11", "08:00")).toEqual({ ok: true });
    expect(on("2026-06-11", "09:01")).toEqual({ ok: false, reason: "expired" });
  });

  test("arriving after the window closes is expired", () => {
    const pass = onePass({ arrival_time_start: "06:00", arrival_time_end: "09:00" });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: false, reason: "expired" });
  });

  test("a pass inside its date and time window is valid", () => {
    expect(evaluatePassValidity(onePass(), false, NOW)).toEqual({ ok: true });
  });

  test("a recurring pass on one of its chosen days, inside the window, is valid", () => {
    const pass = onePass({
      pass_type: "recurring",
      valid_from: "2026-06-01",
      valid_until: "2026-06-30",
      recurring_days: [3, 6], // Wednesday and Saturday
    });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: true });
  });

  test("a recurring pass on a day that is not chosen is not yet valid", () => {
    const pass = onePass({
      pass_type: "recurring",
      valid_from: "2026-06-01",
      valid_until: "2026-06-30",
      recurring_days: [6], // Saturday only, but NOW is a Wednesday
    });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: false, reason: "not_yet_valid" });
  });

  test("a recurring pass still respects its own arrival window on a valid day", () => {
    const pass = onePass({
      pass_type: "recurring",
      valid_from: "2026-06-01",
      valid_until: "2026-06-30",
      recurring_days: [3],
      arrival_time_start: "14:00",
      arrival_time_end: "18:00",
    });
    expect(evaluatePassValidity(pass, false, NOW)).toEqual({ ok: false, reason: "not_yet_valid" });
  });
});
