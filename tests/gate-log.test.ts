import { describe, expect, test } from "vitest";
import { describeGateLogRow, describeVisitRow, latestFirst, matchesSearch, type GateLogRow, type VisitRow } from "@/lib/gate-log";

// 09:20 UTC is 11:20 AM in Harare.
function row(overrides: Partial<GateLogRow> = {}): GateLogRow {
  return {
    id: "1",
    result: "allowed",
    reason: null,
    time_in: "2026-06-10T09:20:00Z",
    exit_confirmed_at: null,
    exit_only: false,
    exit_how: null,
    expected_from: null,
    expected_until: null,
    visitor_name: null,
    visitor_phone: null,
    vehicle_plate: null,
    house: null,
    pass: {
      pass_kind: "entry",
      visitor_name: "Peter John",
      visitor_phone: "+263771234567",
      vehicle_plate: "ABC 1234",
      house: { label: "1 Acacia Close" },
    },
    ...overrides,
  };
}

describe("describeGateLogRow", () => {
  test("someone let in with a code", () => {
    expect(describeGateLogRow(row())).toMatchObject({
      name: "Peter John",
      house: "1 Acacia Close",
      plate: "ABC 1234",
      allowed: true,
      manual: false,
      outcome: "In at 11:20 AM",
      reason: null,
    });
  });

  test("someone who has since left", () => {
    expect(describeGateLogRow(row({ exit_confirmed_at: "2026-06-10T12:00:00Z" })).outcome).toBe(
      "In at 11:20 AM, left at 2 PM",
    );
  });

  test("someone the resident said had already left", () => {
    expect(describeGateLogRow(row({ exit_confirmed_at: "2026-06-10T12:00:00Z", exit_how: "resident" })).outcome).toBe(
      "In at 11:20 AM, left at 2 PM, says the resident",
    );
  });

  test("a standing exit pass is a departure, not an arrival", () => {
    const pass = { ...row().pass!, pass_kind: "exit" as const };
    expect(describeGateLogRow(row({ pass, exit_only: true, exit_confirmed_at: "2026-06-10T09:20:00Z" })).outcome).toBe("Left at 11:20 AM");
  });

  test("an unknown code that was turned away", () => {
    expect(describeGateLogRow(row({ result: "denied", reason: "not_found", pass: null }))).toMatchObject({
      name: "Unknown code",
      house: "No house",
      allowed: false,
      manual: false,
      outcome: "Turned away, 11:20 AM",
      reason: "Code not found",
    });
  });

  test("an entry logged by hand after phoning the resident", () => {
    expect(
      describeGateLogRow(row({ pass: null, visitor_name: "Chipo Dube", house: { label: "3 Msasa Drive" } })),
    ).toMatchObject({ name: "Chipo Dube", house: "3 Msasa Drive", manual: true, allowed: true });
  });

  test("a reason typed as plain text is shown as it is", () => {
    expect(describeGateLogRow(row({ result: "denied", reason: "Denied by guard" })).reason).toBe("Denied by guard");
  });
});

describe("describeVisitRow", () => {
  const today = "2026-12-26";
  const visit = (over: Partial<VisitRow> = {}): VisitRow => ({
    id: "v1",
    result: "allowed",
    reason: null,
    time_in: "2026-12-26T09:20:00Z",
    exit_confirmed_at: null,
    exit_only: false,
    exit_how: null,
    expected_from: null,
    expected_until: null,
    visitor_name: null,
    visitor_phone: null,
    vehicle_plate: null,
    house: null,
    pass: {
      pass_kind: "entry",
      code: "482913",
      visitor_name: "Peter John",
      visitor_phone: "+263771234567",
      vehicle_plate: "ABC 1234",
      house: { label: "1 Acacia Close" },
    },
    guard: { full_name: "Farai Chikafu" },
    ...over,
  });

  test("someone in the estate now", () => {
    expect(describeVisitRow(visit(), today)).toMatchObject({
      name: "Peter John",
      code: "482 913",
      time: "11:20 AM",
      tone: "inside",
      status: "Inside",
      detail: null,
    });
  });

  test("someone who left, the same day or later", () => {
    expect(describeVisitRow(visit({ exit_confirmed_at: "2026-12-26T10:15:00Z" }), today).status).toBe("Left 12:15 PM");
    const overnight = visit({ time_in: "2026-12-20T15:00:00Z", exit_confirmed_at: "2026-12-21T07:00:00Z" });
    expect(describeVisitRow(overnight, today)).toMatchObject({ time: "Sun 20 Dec, 5 PM", status: "Left Mon 21 Dec, 9 AM" });
  });

  test("says they were let in, whether they're still inside or have left", () => {
    const left = visit({ exit_confirmed_at: "2026-12-26T10:15:00Z" });
    expect(describeVisitRow(visit(), today)).toMatchObject({ letIn: true, time: "11:20 AM", status: "Inside" });
    expect(describeVisitRow(left, today)).toMatchObject({ letIn: true, time: "11:20 AM", status: "Left 12:15 PM" });
  });

  test("lists a visit under the day it last changed, and says when a time was another day", () => {
    const late = visit({ time_in: "2026-12-25T20:09:00Z", exit_confirmed_at: "2026-12-25T22:13:00Z" });
    expect(describeVisitRow(late, today)).toMatchObject({
      day: "Today",
      arrived: { time: "10:09 PM", day: "Yesterday" },
      left: { time: "12:13 AM", day: null },
    });
    expect(describeVisitRow(visit(), today)).toMatchObject({
      day: "Today",
      arrived: { time: "11:20 AM", day: null },
      left: null,
    });
  });

  test("someone only leaving has no arrival", () => {
    const leaving = visit({ exit_only: true, exit_confirmed_at: "2026-12-26T09:20:00Z" });
    expect(describeVisitRow(leaving, today)).toMatchObject({ arrived: null, left: { time: "11:20 AM", day: null } });
  });

  test("someone who has just left goes above a later arrival", () => {
    const left = visit({ id: "left", time_in: "2026-12-25T20:09:00Z", exit_confirmed_at: "2026-12-25T22:13:00Z" });
    const wrongCode = visit({ id: "wrong", time_in: "2026-12-25T22:12:00Z", result: "denied" });
    const older = visit({ id: "older", time_in: "2026-12-25T20:16:00Z" });
    expect([older, wrongCode, left].sort(latestFirst).map((row) => row.id)).toEqual(["left", "wrong", "older"]);
  });

  test("keeps the order of visits a few millionths of a second apart", () => {
    const at = (id: string, fraction: string) => visit({ id, time_in: `2026-12-26T09:20:00${fraction}+00:00` });
    const rows = [at("a", ".094"), at("b", ".0947"), at("c", ".094765"), at("d", "")];
    expect(rows.sort(latestFirst).map((row) => row.id)).toEqual(["c", "b", "a", "d"]);
  });

  test("never says someone was let in when they were turned away or only leaving", () => {
    expect(describeVisitRow(visit({ result: "denied", reason: "not_found" }), today).letIn).toBe(false);
    const leaving = visit({ exit_only: true, exit_confirmed_at: "2026-12-26T09:20:00Z" });
    expect(describeVisitRow(leaving, today).letIn).toBe(false);
  });

  test("an old visit with no exit isn't called inside", () => {
    expect(describeVisitRow(visit({ time_in: "2026-12-20T15:00:00Z" }), today)).toMatchObject({
      tone: "gone",
      letIn: true,
      status: "No exit logged",
      detail: null,
    });
  });

  test("a visit agreed by phone is inside until signed out, then only for a day", () => {
    const row = visit({ pass: null, visitor_name: "Courier", house: { label: "4 Flamboyant Rd" } });
    expect(describeVisitRow(row, today)).toMatchObject({ code: null, status: "Inside", detail: "Agreed by phone" });
    const old = { ...row, time_in: "2026-12-20T15:00:00Z" };
    expect(describeVisitRow(old, today)).toMatchObject({ status: "No exit logged", detail: "Agreed by phone" });
  });

  // Expected between 10 and 11 AM; arrived at 11:20 AM.
  const planned = (over: Partial<VisitRow> = {}) =>
    visit({ expected_from: "2026-12-26T08:00:00Z", expected_until: "2026-12-26T09:00:00Z", ...over });

  test("someone expected is inside for as long as they stay", () => {
    for (const day of ["2026-12-26", "2026-12-29"]) {
      expect(describeVisitRow(planned(), day)).toMatchObject({
        tone: "inside",
        status: "Inside",
        detail: null,
        expected: "10 AM to 11 AM",
        punctuality: "20 min late",
      });
    }
  });

  test("says how someone left when no exit code was checked", () => {
    const left = (exit_how: VisitRow["exit_how"]) =>
      describeVisitRow(planned({ exit_confirmed_at: "2026-12-26T11:00:00Z", exit_how }), today);
    expect(left("code")).toMatchObject({ status: "Left 1 PM", detail: null });
    expect(left("guard").detail).toBe("Signed out without a code");
    expect(left("resident").detail).toBe("The resident said they'd left");
  });

  test("the visit's own record of who and where wins over the pass", () => {
    const moved = visit({ visitor_name: "Peter John", house: { label: "9 Old House" } });
    expect(describeVisitRow(moved, today).house).toBe("9 Old House");
    expect(matchesSearch(moved, "old house")).toBe(true);
  });

  test("someone turned away, and why", () => {
    const row = visit({ result: "denied", reason: "not_found", pass: null, guard: null });
    expect(describeVisitRow(row, today)).toMatchObject({
      name: "Unknown code",
      guard: "Unknown guard",
      tone: "away",
      status: "Turned away",
      detail: "Code not found",
    });
  });

  test("search finds names, houses, guards, and codes or plates with or without the gap", () => {
    for (const text of ["peter", "acacia", "farai", "482913", "482 913", "abc1234", "ABC 1234", "  "]) {
      expect(matchesSearch(visit(), text), text).toBe(true);
    }
    expect(matchesSearch(visit(), "tariro")).toBe(false);
  });
});
