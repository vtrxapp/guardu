import { describe, expect, test } from "vitest";
import { describeGateLogRow, type GateLogRow } from "@/lib/gate-log";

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
