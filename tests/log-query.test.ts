// The visitor log's real queries. Creates visits, so like visit-rules.test.ts
// it only ever runs against a database on this computer, never the live one.
import { beforeAll, describe, expect, test, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readLogFilter, type LogFilter } from "@/lib/log-filter";
import { loadLatest, searchLog } from "@/lib/log-query";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url) && serviceKey !== "";

let admin: SupabaseClient;
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => admin }));

const run = crypto.randomUUID().slice(0, 8);
let estate: string, houseA: string, houseB: string, guard1: string, guard2: string;

const show = (filter: Partial<LogFilter>) => readLogFilter((name) => filter[name as keyof LogFilter]);
const names = (rows: { visitor_name: string | null }[]) => rows.map((row) => row.visitor_name ?? "Wrong code");

describe.skipIf(!isLocal)("the visitor log", () => {
  beforeAll(async () => {
    admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const add = async (table: string, rows: object[]) => {
      const { data, error } = await admin.from(table).insert(rows).select("id");
      if (error) throw new Error(`${table}: ${error.message}`);
      return data.map((row) => row.id as string);
    };
    [estate] = await add("estates", [{ name: `Log ${run}` }]);
    [houseA, houseB] = await add("houses", [
      { estate_id: estate, label: "House A" },
      { estate_id: estate, label: "House B" },
    ]);
    [guard1, guard2] = await Promise.all(
      ["one", "two"].map(async (name) => {
        const email = `log-${name}-${run}@local.test`;
        const { data, error } = await admin.auth.admin.createUser({ email, password: "Local-Test-Only-1", email_confirm: true });
        if (error) throw error;
        await add("profiles", [{ id: data.user.id, estate_id: estate, role: "guard", full_name: name, email }]);
        return data.user.id;
      }),
    );

    // They come in first and leave afterwards, as at a real gate: a visit logged
    // with its exit already filled in counts as someone only leaving.
    const visit = async (visitor_name: string | null, time_in: string, left: string | null, extra = {}) => {
      const [id] = await add("entry_log", [
        { estate_id: estate, guard_id: guard1, house_id: houseA, result: "allowed", visitor_name, time_in, ...extra },
      ]);
      if (!left) return;
      const { error } = await admin
        .from("entry_log")
        .update({ exit_confirmed_at: left, exit_confirmed_by: guard1, exit_how: "guard" })
        .eq("id", id);
      if (error) throw new Error(error.message);
    };
    // Harare is two hours ahead, so 10:13 PM UTC is 12:13 AM the next day.
    await Promise.all([
      visit("Stayed late", "2026-06-09T20:09:00Z", "2026-06-09T22:13:00Z"),
      visit(null, "2026-06-09T22:12:00Z", null, { house_id: null, result: "denied", reason: "not_found" }),
      visit("Still here", "2026-06-09T20:30:00Z", null, { house_id: houseB, guard_id: guard2 }),
      visit("Came and went", "2026-06-08T08:00:00Z", "2026-06-08T09:00:00Z"),
      visit("Stayed for days", "2026-06-01T08:00:00Z", "2026-06-09T21:00:00Z", { house_id: houseB }),
    ]);
  }, 30_000);

  const newestFirst = ["Stayed late", "Wrong code", "Stayed for days", "Still here", "Came and went"];

  test("whatever happened last is at the top, coming or leaving", async () => {
    expect(names(await loadLatest(estate, 8))).toEqual(newestFirst);
  });

  test("asking for only a few still finds an old visit that has just ended", async () => {
    for (const few of [1, 2, 3, 4]) expect(names(await loadLatest(estate, few))).toEqual(newestFirst.slice(0, few));
  });

  test("the full log agrees, whether it is cut short, searched or downloaded", async () => {
    const june = show({ from: "2026-06-01", to: "2026-06-30" });
    expect(await searchLog(estate, june, 2)).toMatchObject({ total: 5, turnedAway: 1 });
    expect(names((await searchLog(estate, june, 2)).rows)).toEqual(newestFirst.slice(0, 2));
    expect(names((await searchLog(estate, june)).rows)).toEqual(newestFirst);
    expect(names((await searchLog(estate, { ...june, q: "stayed" }, 50)).rows)).toEqual(["Stayed late", "Stayed for days"]);
  });

  test("a day shows everyone who came or left on it", async () => {
    const on = async (day: string, extra = {}) =>
      names((await searchLog(estate, show({ from: day, to: day, ...extra }), 50)).rows);
    expect(await on("2026-06-10")).toEqual(["Stayed late", "Wrong code"]);
    expect(await on("2026-06-10", { status: "left" })).toEqual(["Stayed late"]);
    expect(await on("2026-06-10", { status: "in" })).toEqual([]);
    expect(await on("2026-06-09", { status: "in" })).toEqual(["Stayed late", "Still here"]);
  });

  test("narrows to one house, one guard, or how they came", async () => {
    const june = { from: "2026-06-01", to: "2026-06-30" };
    const only = async (extra: Partial<LogFilter>) =>
      names((await searchLog(estate, show({ ...june, ...extra }), 50)).rows);
    expect(await only({ house: houseB })).toEqual(["Stayed for days", "Still here"]);
    expect(await only({ guard: guard2 })).toEqual(["Still here"]);
    expect(await only({ house: houseB, guard: guard1 })).toEqual(["Stayed for days"]);
    expect(await only({ by: "code" })).toEqual([]);
    expect(await only({ by: "phone", house: houseA })).toEqual(["Stayed late", "Came and went"]);
  });
});
