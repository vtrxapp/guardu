import { describe, expect, test, vi } from "vitest";
import { fetchAll } from "@/lib/fetch-all";

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }));

// Behaves like the database: never more than `cap` rows per request.
const table = (total: number, cap = 1000) =>
  vi.fn(async (from: number, to: number) => ({
    data: rows(total).slice(from, Math.min(to + 1, from + cap)),
    error: null,
    count: total,
  }));

describe("fetchAll", () => {
  test("one request is enough for a short list", async () => {
    const page = table(12);
    expect(await fetchAll(page)).toHaveLength(12);
    expect(page).toHaveBeenCalledTimes(1);
  });

  test("gets every row past the 1,000 limit, in order", async () => {
    const page = table(2345);
    const all = await fetchAll(page);
    expect(all.map((r) => r.id)).toEqual(rows(2345).map((r) => r.id));
    expect(page).toHaveBeenCalledTimes(3);
  });

  test("still gets everything if the database's limit is lower", async () => {
    expect(await fetchAll(table(950, 200))).toHaveLength(950);
  });

  test("a row that shifts onto the next page is only counted once", async () => {
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: "a" }, { id: "b" }], error: null, count: 3 })
      .mockResolvedValueOnce({ data: [{ id: "b" }, { id: "c" }], error: null, count: 4 });
    expect((await fetchAll(page)).map((r) => (r as { id: string }).id)).toEqual(["a", "b", "c"]);
  });

  test("fails loudly rather than returning part of the list", async () => {
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: "a" }], error: null, count: 2 })
      .mockResolvedValueOnce({ data: null, error: { message: "timeout" }, count: null });
    await expect(fetchAll(page)).rejects.toThrow("timeout");
  });
});
