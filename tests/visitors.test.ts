import { describe, expect, test } from "vitest";
import {
  describeDays,
  describeInvite,
  describeVisit,
  formatPassCode,
  hasOpenVisit,
  initials,
  type InviteDraft,
  laterNow,
  midSentence,
  nextVisitDate,
  relativeDay,
  scheduleProblem,
  sortVisitors,
  upcomingVisit,
  visitorGroup,
  type VisitorPass,
} from "@/lib/visitors";
import { evaluatePassValidity } from "@/lib/gate-check";
import { buildPassMessage } from "@/lib/whatsapp";

const NOW = { today: "2026-06-10", time: "10:00" }; // a Wednesday

function pass(overrides: Partial<VisitorPass> = {}): VisitorPass {
  return {
    id: "p1",
    code: "482913",
    visitor_name: "Tariro Moyo",
    visitor_phone: "+263771234567",
    vehicle_plate: null,
    pass_type: "one_visit",
    pass_kind: "entry",
    linked_pass_id: null,
    valid_from: "2026-06-10",
    valid_until: "2026-06-10",
    arrival_time_start: "14:00:00",
    arrival_time_end: "16:00:00",
    recurring_days: null,
    display: "active",
    visit: null,
    ...overrides,
  };
}
const weekly = (overrides: Partial<VisitorPass> = {}) =>
  pass({
    pass_type: "recurring",
    valid_from: "2026-06-01",
    valid_until: "2026-06-30",
    recurring_days: [4, 1],
    ...overrides,
  });
// 08:00Z is 10 AM in Harare.
const visit = (timeIn: string, exitConfirmedAt: string | null = null, expectedFrom: string | null = null) => ({
  id: "v1",
  timeIn,
  exitCode: null,
  exitConfirmedAt,
  expectedFrom,
});

describe("names, codes and days", () => {
  test("initials use the first and last word", () => {
    expect(initials("Tariro Moyo")).toBe("TM");
    expect(initials("  anna maria de sousa ")).toBe("AS");
    expect(initials("Peter")).toBe("P");
    expect(initials("")).toBe("?");
  });

  test("a six-digit code is split in two, anything else is left alone", () => {
    expect(formatPassCode("042913")).toBe("042 913");
    expect(formatPassCode("AB12")).toBe("AB12");
  });

  test("days near today get a word, the rest a short date", () => {
    expect(relativeDay("2026-06-10", NOW.today)).toBe("Today");
    expect(relativeDay("2026-06-11", NOW.today)).toBe("Tomorrow");
    expect(relativeDay("2026-06-09", NOW.today)).toBe("Yesterday");
    expect(relativeDay("2026-06-20", NOW.today)).toBe("Sat 20 Jun");
    expect(relativeDay("2027-01-02", NOW.today)).toBe("Sat 2 Jan 2027");
    expect(relativeDay("2027-01-01", "2026-12-31")).toBe("Tomorrow");
  });

  test("those words lose their capital inside a sentence, with or without a time", () => {
    expect(["Yesterday", "Yesterday, 5:46 PM", "Sat 20 Jun, 5 PM"].map(midSentence)).toEqual([
      "yesterday",
      "yesterday, 5:46 PM",
      "Sat 20 Jun, 5 PM",
    ]);
  });

  test("repeating days read naturally whatever order they're stored in", () => {
    expect(describeDays([4, 1])).toBe("Mon and Thu");
    expect(describeDays([5, 1, 3])).toBe("Mon, Wed and Fri");
    expect(describeDays([1, 2, 3, 4, 5])).toBe("Weekdays");
    expect(describeDays([1, 2, 3, 4, 5, 6, 7])).toBe("Every day");
  });
});

describe("nextVisitDate", () => {
  test("one visit counts until the gate stops accepting it, then not at all", () => {
    expect(nextVisitDate(pass(), NOW)).toBe("2026-06-10");
    expect(nextVisitDate(pass(), { ...NOW, time: "16:30" })).toBe("2026-06-10");
    expect(nextVisitDate(pass(), { ...NOW, time: "16:31" })).toBeNull();
    expect(nextVisitDate(pass({ valid_from: "2026-06-20" }), NOW)).toBe("2026-06-20");
  });

  test("one visit due just before midnight still counts just after it", () => {
    const late = pass({ arrival_time_start: "23:00:00", arrival_time_end: "23:50:00" });
    const after = (time: string) => ({ today: "2026-06-11", time });
    expect(nextVisitDate(late, after("00:20"))).toBe("2026-06-10");
    expect(nextVisitDate(late, after("00:21"))).toBeNull();
    expect(describeVisit(late, after("00:10"))).toBe("Yesterday, 11 PM to 11:50 PM");
    expect(nextVisitDate(pass(), after("00:10"))).toBeNull();
    // The list and the gate have to agree.
    for (const time of ["00:20", "00:21"]) {
      const gate = evaluatePassValidity({ ...late, status: "active" }, false, { ...after(time), isoDow: 4 });
      expect(gate.ok).toBe(nextVisitDate(late, after(time)) !== null);
    }
  });

  test("a repeat pass gives the next chosen day", () => {
    expect(nextVisitDate(weekly(), NOW)).toBe("2026-06-11");
    expect(nextVisitDate(weekly({ recurring_days: [3] }), NOW)).toBe("2026-06-10");
    expect(nextVisitDate(weekly({ recurring_days: [3] }), { ...NOW, time: "17:00" })).toBe("2026-06-17");
    expect(nextVisitDate(weekly({ recurring_days: [3] }), NOW, true)).toBe("2026-06-17");
  });

  test("a repeat pass stops at its last day and waits for its first", () => {
    expect(nextVisitDate(weekly({ valid_until: "2026-06-10" }), NOW)).toBeNull();
    expect(nextVisitDate(weekly({ valid_from: "2026-06-16" }), NOW)).toBe("2026-06-18");
  });
});

describe("visitorGroup", () => {
  test("someone who arrived and hasn't left is inside, even though the pass is used", () => {
    const p = pass({ display: "used", visit: visit("2026-06-10T07:20:00Z") });
    expect(visitorGroup(p, NOW)).toBe("inside");
    expect(describeVisit(p, NOW)).toBe("Arrived 9:20 AM");
  });

  test("someone expected stays inside until they're signed out, however long that is", () => {
    const p = pass({ display: "used", visit: visit("2026-06-07T07:20:00Z", null, "2026-06-07T07:00:00Z") });
    expect(visitorGroup(p, NOW)).toBe("inside");
    expect(describeVisit(p, NOW)).toBe("Arrived Sun 7 Jun, 9:20 AM");
  });

  test("an old arrival with no exit logged isn't still inside, but can still get an exit code", () => {
    const p = pass({ display: "used", visit: visit("2026-06-07T07:20:00Z") });
    expect(visitorGroup(p, NOW)).toBe("past");
    expect(hasOpenVisit(p)).toBe(true);
    expect(describeVisit(p, NOW)).toBe("Arrived Sun 7 Jun, 9:20 AM, no exit logged");
  });

  test("a weekly visitor with a missed exit goes back to expected", () => {
    expect(visitorGroup(weekly({ visit: visit("2026-06-04T07:20:00Z") }), NOW)).toBe("expected");
  });

  test("a weekly visitor who left today is next due another day", () => {
    const p = weekly({ recurring_days: [3], visit: visit("2026-06-10T06:00:00Z", "2026-06-10T07:00:00Z") });
    expect(visitorGroup(p, NOW)).toBe("expected");
    expect(upcomingVisit(p, NOW)).toBe("2026-06-17");
  });

  test("an exit code is never someone inside", () => {
    expect(visitorGroup(pass({ pass_kind: "exit", visit: visit("2026-06-10T07:20:00Z") }), NOW)).toBe("expected");
  });
});

describe("describeVisit", () => {
  test("covers every way a pass can end", () => {
    expect(describeVisit(pass(), NOW)).toBe("Today, 2 PM to 4 PM");
    expect(describeVisit(pass(), { ...NOW, time: "17:00" })).toBe("Was due by 4 PM today");
    expect(describeVisit(weekly(), NOW)).toBe("Mon and Thu, 2 PM to 4 PM");
    expect(describeVisit(weekly({ valid_from: "2026-06-16", display: "upcoming" }), NOW)).toBe(
      "Mon and Thu, 2 PM to 4 PM, from Tue 16 Jun",
    );
    expect(
      describeVisit(pass({ display: "used", visit: visit("2026-06-09T07:00:00Z", "2026-06-09T19:34:00Z") }), NOW),
    ).toBe("Left yesterday, 9:34 PM");
    expect(describeVisit(pass({ display: "expired", valid_until: "2026-06-09" }), NOW)).toBe("Expired yesterday");
    expect(describeVisit(pass({ display: "cancelled" }), NOW)).toBe("Cancelled, was for today");
  });
});

test("sortVisitors puts the soonest arrival first and missed ones last", () => {
  const missed = pass({ id: "missed", arrival_time_start: "08:00", arrival_time_end: "09:00" });
  const later = pass({ id: "later", valid_from: "2026-06-20" });
  const thursday = weekly({ id: "thursday" });
  const today = pass({ id: "today" });
  expect(sortVisitors([missed, later, thursday, today], "expected", NOW).map((p) => p.id)).toEqual([
    "today",
    "thursday",
    "later",
    "missed",
  ]);
});

describe("describeInvite", () => {
  const draft: InviteDraft = {
    name: "Tariro Moyo",
    kind: "entry",
    repeat: false,
    date: "2026-06-10",
    from: "2026-06-10",
    until: "2026-07-10",
    days: [],
    start: "14:00",
    end: "16:00",
  };

  test("says back what will be created", () => {
    expect(describeInvite(draft, NOW)).toEqual({ ok: true, text: "Tariro can come in once, today, 2 PM to 4 PM." });
    expect(describeInvite({ ...draft, name: "", kind: "exit", date: "2026-06-11" }, NOW).text).toBe(
      "Your visitor can leave once, tomorrow, 2 PM to 4 PM.",
    );
    expect(describeInvite({ ...draft, repeat: true, days: [1, 4] }, NOW).text).toBe(
      "Tariro can come in every Mon and Thu, 2 PM to 4 PM, until Fri 10 Jul.",
    );
    expect(describeInvite({ ...draft, repeat: true, days: [1, 2, 3, 4, 5] }, NOW).text).toContain("on weekdays");
  });

  test("an invitation can't start in the past, but a repeat pass that has begun can be changed", () => {
    expect(describeInvite({ ...draft, date: "2026-06-09" }, NOW).ok).toBe(false);
    const begun = { ...draft, repeat: true, days: [1], from: "2026-06-01" };
    expect(describeInvite(begun, NOW).ok).toBe(false);
    expect(scheduleProblem(begun, NOW)).toBeNull();
    expect(scheduleProblem({ ...draft, start: "nonsense" }, NOW)).not.toBeNull();
    expect(scheduleProblem({ ...draft, date: "2026-99-99" }, NOW)).not.toBeNull();
    expect(scheduleProblem({ ...draft, date: "2027-02-30" }, NOW)).not.toBeNull();
  });

  test("catches a pass that could never open the gate", () => {
    expect(describeInvite(draft, { ...NOW, time: "17:00" }).ok).toBe(false);
    expect(describeInvite({ ...draft, end: "14:00" }, NOW).ok).toBe(false);
    expect(describeInvite({ ...draft, repeat: true }, NOW).ok).toBe(false);
    expect(describeInvite({ ...draft, date: "" }, NOW).ok).toBe(false);
  });
});

test("the WhatsApp message calls an exit code an exit code", () => {
  const exit = buildPassMessage(pass({ pass_kind: "exit" }), "Test Estate", "1 Acacia Close", "Rutendo");
  expect(exit).toContain("here is your exit code");
  expect(exit).toContain("when you leave");
  expect(buildPassMessage(pass(), "Test Estate", "1 Acacia Close", "Rutendo")).toContain("visitor access code");
  expect(buildPassMessage(pass(), "Test Estate", "1 Acacia Close", "Rutendo")).not.toMatch(/leav/);
});

describe("laterNow", () => {
  const now = { today: "2026-12-31", time: "23:55" };
  const minutes = (n: number) => n * 60_000;

  test("counts on from the time it was given", () => {
    expect(laterNow(now, 0)).toEqual(now);
    expect(laterNow(now, minutes(4))).toEqual({ today: "2026-12-31", time: "23:59" });
  });

  test("moves on to the next day at midnight in Harare", () => {
    expect(laterNow(now, minutes(5))).toEqual({ today: "2027-01-01", time: "00:00" });
    expect(laterNow(now, minutes(26 * 60))).toEqual({ today: "2027-01-02", time: "01:55" });
  });
});
