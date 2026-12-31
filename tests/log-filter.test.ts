import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { logHref, readLogFilter } from "@/lib/log-filter";

const ID = "21111111-1111-1111-1111-111111111111";
const read = (params: Record<string, string>) => readLogFilter((name) => params[name]);

describe("log filter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  test("shows the last 30 days when nothing is chosen", () => {
    expect(read({})).toEqual({ from: "2026-11-27", to: "2026-12-26", q: "", status: "", house: "", guard: "", by: "" });
  });

  test("ignores dates that don't exist and statuses it doesn't know", () => {
    expect(read({ from: "2026-02-30", to: "soon", status: "everything" })).toEqual(read({}));
  });

  test("ignores a house, guard or way of coming that can't be right", () => {
    expect(read({ house: "1 Acacia Close", guard: `${ID},x`, by: "boat" })).toEqual(read({}));
  });

  test("reads a house or guard in capitals as the same one", () => {
    const id = "2abcdef1-1111-1111-1111-111111111111";
    expect(read({ house: id.toUpperCase(), guard: id.toUpperCase() })).toMatchObject({ house: id, guard: id });
  });

  test("dates the wrong way round still cover the days between", () => {
    expect(read({ from: "2026-12-20", to: "2026-12-10" })).toMatchObject({ from: "2026-12-10", to: "2026-12-20" });
  });

  test("survives the trip through the address bar", () => {
    const filter = { from: "2026-12-01", to: "2026-12-26", q: "Peter & co", status: "inside" as const, house: ID, guard: ID, by: "phone" as const };
    const url = new URL(logHref(filter), "http://localhost");
    expect(readLogFilter((name) => url.searchParams.get(name))).toEqual(filter);
    expect(logHref({})).toBe("/manager/log");
  });
});
