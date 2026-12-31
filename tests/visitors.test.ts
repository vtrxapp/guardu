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
  nextVisitDate,
  overdueBy,
  relativeDay,
  scheduleProblem,
  sortVisitors,
  upcomingVisit,
  visitorGroup,
  type VisitorPass,
} from "@/lib/visitors";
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
const visit = (timeIn: string, exitConfirmedAt: string | null = null, dueOutAt: string | null = null) => ({
  id: "v1",
  timeIn,
  exitCode: null,
  exitConfirmedAt,
  dueOutAt,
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

  test("repeating days read naturally whatever order they're stored in", () => {
    expect(describeDays([4, 1])).toBe("Mon and Thu");
    expect(describeDays([5, 1, 3])).toBe("Mon, Wed and Fri");
    expect(describeDays([1, 2, 3, 4, 5])).toBe("Weekdays");
    expect(describeDays([1, 2, 3, 4, 5, 6, 7])).toBe("Every day");
  });
});

describe("nextVisitDate", () => {
  test("one visit counts until its last minute, then not at all", () => {
    expect(nextVisitDate(pass(), NOW)).toBe("2026-06-10");
    expect(nextVisitDate(pass(), { ...NOW, time: "16:00" })).toBe("2026-06-10");
    expect(nextVisitDate(pass(), { ...NOW, time: "16:01" })).toBeNull();
    expect(nextVisitDate(pass({ valid_from: "2026-06-20" }), NOW)).toBe("2026-06-20");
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

  test("someone with a leaving time stays inside until they're signed out", () => {
    const p = pass({ display: "used", visit: visit("2026-06-07T07:20:00Z", null, "2026-06-07T12:00:00Z") });
    expect(visitorGroup(p, NOW)).toBe("inside");
    expect(describeVisit(p, NOW)).toBe("Was due to leave Sun 7 Jun, 2 PM");
    expect(overdueBy(p, NOW)).toBe("2 days");
    const onTime = pass({ display: "used", visit: visit("2026-06-10T07:20:00Z", null, "2026-06-10T14:00:00Z") });
    expect(describeVisit(onTime, NOW)).toBe("Arrived 9:20 AM, leaves by 4 PM");
    expect(overdueBy(onTime, NOW)).toBeNull();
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
  test("a longer stay names its last day and can still begin after its first", () => {
    const stay = pass({ valid_from: "2026-06-09", valid_until: "2026-06-12", arrival_time_start: "18:00", arrival_time_end: "09:00" });
    expect(describeVisit(stay, NOW)).toBe("Yesterday, 6 PM to Fri 12 Jun, 9 AM");
    expect(nextVisitDate(stay, NOW)).toBe("2026-06-10");
    expect(nextVisitDate(stay, { today: "2026-06-12", time: "09:01" })).toBeNull();
  });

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
    leaveDate: "2026-06-10",
    from: "2026-06-10",
    until: "2026-07-10",
    days: [],
    start: "14:00",
    end: "16:00",
  };

  test("says back what will be created", () => {
    expect(describeInvite(draft, NOW)).toEqual({ ok: true, text: "Tariro can come in once, today, 2 PM to 4 PM." });
    expect(describeInvite({ ...draft, name: "", kind: "exit", date: "2026-06-11", leaveDate: "2026-06-11" }, NOW).text).toBe(
      "Your visitor can leave once, tomorrow, 2 PM to 4 PM.",
    );
    expect(describeInvite({ ...draft, repeat: true, days: [1, 4] }, NOW).text).toBe(
      "Tariro can come in every Mon and Thu, 2 PM to 4 PM, until Fri 10 Jul.",
    );
    expect(describeInvite({ ...draft, repeat: true, days: [1, 2, 3, 4, 5] }, NOW).text).toContain("on weekdays");
  });

  test("says when a visit runs on to another day", () => {
    const overnight = { ...draft, start: "18:00", end: "09:00", leaveDate: "2026-06-11" };
    expect(describeInvite(overnight, NOW)).toEqual({
      ok: true,
      text: "Tariro can come in once, today, 6 PM to tomorrow, 9 AM.",
    });
    expect(describeInvite({ ...overnight, leaveDate: "2026-06-10" }, NOW).ok).toBe(false);
    expect(describeInvite({ ...overnight, leaveDate: "2026-06-09" }, NOW).ok).toBe(false);
    expect(describeInvite({ ...overnight, leaveDate: "2026-07-11" }, NOW).ok).toBe(false);
    expect(describeInvite({ ...overnight, leaveDate: "2026-07-10" }, NOW).ok).toBe(true);
  });

  test("an invitation can't start in the past, but one that already began can be kept", () => {
    const begun = { ...draft, date: "2026-06-08", leaveDate: "2026-06-12" };
    expect(describeInvite(begun, NOW).ok).toBe(false);
    expect(scheduleProblem(begun, NOW)).toBeNull();
    expect(scheduleProblem({ ...draft, start: "nonsense" }, NOW)).not.toBeNull();
    expect(scheduleProblem({ ...draft, date: "2026-99-99" }, NOW)).not.toBeNull();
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
  expect(buildPassMessage(pass(), "Test Estate", "1 Acacia Close", "Rutendo")).toContain("Please leave by 4 PM.");
  expect(exit).not.toContain("leave by");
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
