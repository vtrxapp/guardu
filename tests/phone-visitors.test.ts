import { expect, test } from "vitest";
import { toPhoneVisitor, visitorHref } from "@/app/(app)/resident/load-visitors";
import { describeVisit, hasOpenVisit, visitorGroup } from "@/lib/visitors";

const NOW = { today: "2026-06-10", time: "10:00" };
const visitor = (extra = {}) =>
  toPhoneVisitor({
    id: "v1",
    visitor_name: "Rudo Phiri",
    visitor_phone: "+263771234567",
    vehicle_plate: "AGH 9087",
    time_in: "2026-06-10T07:20:00Z",
    exit_code: null,
    exit_confirmed_at: null,
    expected_from: null,
    ...extra,
  });

test("someone let in by phone is inside, and opens their visit rather than a pass", () => {
  const v = visitor();
  expect(visitorGroup(v, NOW)).toBe("inside");
  expect(hasOpenVisit(v)).toBe(true);
  expect(describeVisit(v, NOW)).toBe("Arrived 9:20 AM");
  expect(visitorHref(v)).toBe("/resident/visits/v1");
});

test("they stay inside overnight, and are in the past once they've left", () => {
  expect(visitorGroup(visitor(), { today: "2026-06-11", time: "08:00" })).toBe("inside");
  const left = visitor({ exit_confirmed_at: "2026-06-10T07:45:00Z" });
  expect(visitorGroup(left, NOW)).toBe("past");
  expect(describeVisit(left, NOW)).toBe("Left 9:45 AM");
});

test("an old visit with no exit logged is in the past, but can still be closed", () => {
  const v = visitor({ time_in: "2026-06-01T07:20:00Z" });
  expect(visitorGroup(v, NOW)).toBe("past");
  expect(hasOpenVisit(v)).toBe(true);
});
