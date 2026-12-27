import { describe, expect, test } from "vitest";
import { describeGateLogRow, describeVisitRow, matchesSearch, type GateLogRow, type VisitRow } from "@/lib/gate-log";

// 09:20 UTC is 11:20 AM in Harare.
function row(overrides: Partial<GateLogRow> = {}): GateLogRow {
  return {
    id: "1",
    result: "allowed",
    reason: null,
    time_in: "2026-06-10T09:20:00Z",
    exit_confirmed_at: null,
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

  test("a standing exit pass is a departure, not an arrival", () => {
    const pass = { ...row().pass!, pass_kind: "exit" as const };
    expect(describeGateLogRow(row({ pass, exit_confirmed_at: "2026-06-10T09:20:00Z" })).outcome).toBe("Left at 11:20 AM");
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

  test("an old visit with no exit isn't called inside", () => {
    expect(describeVisitRow(visit({ time_in: "2026-12-20T15:00:00Z" }), today)).toMatchObject({
      tone: "gone",
      status: "Let in",
      detail: "No exit logged",
    });
  });

  test("a visit agreed by phone can't be tracked out", () => {
    const row = visit({ pass: null, visitor_name: "Courier", house: { label: "4 Flamboyant Rd" } });
    expect(describeVisitRow(row, today)).toMatchObject({ code: null, status: "Let in", detail: "Agreed by phone" });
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
