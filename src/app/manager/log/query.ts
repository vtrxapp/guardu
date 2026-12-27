import { fetchAll } from "@/lib/fetch-all";
import { matchesSearch, VISIT_SELECT, type VisitRow } from "@/lib/gate-log";
import { createClient } from "@/lib/supabase/server";
import { addDays, harareDayRangeUtc, harareToday } from "@/lib/time";
import type { LogFilter } from "./filter";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Exits are only tracked for visits made with a pass, so "inside" and "no
// exit logged" leave out visits agreed by phone. They split at yesterday:
// see isInside in lib/overview.ts for why.
function visitsQuery(supabase: Supabase, estateId: string, filter: LogFilter, select: string, head = false) {
  const query = supabase
    .from("entry_log")
    .select(select, { count: "exact", head })
    .eq("estate_id", estateId)
    .gte("time_in", harareDayRangeUtc(filter.from).start)
    .lt("time_in", harareDayRangeUtc(filter.to).end);

  const recent = harareDayRangeUtc(addDays(harareToday(), -1)).start;
  switch (filter.status) {
    case "in":
      // A row with both a pass and its own copy of the name is a standing
      // exit pass being used to leave, which nobody came in on.
      return query.eq("result", "allowed").or("pass_id.is.null,visitor_name.is.null");
    case "inside":
      return query.eq("result", "allowed").is("exit_confirmed_at", null).not("pass_id", "is", null).gte("time_in", recent);
    case "open":
      return query.eq("result", "allowed").is("exit_confirmed_at", null).not("pass_id", "is", null).lt("time_in", recent);
    case "left":
      return query.not("exit_confirmed_at", "is", null);
    case "away":
      return query.eq("result", "denied");
    default:
      return query;
  }
}

export type LogResult = {
  rows: VisitRow[];
  /** Everything that matches, however many rows were asked for. */
  total: number;
  turnedAway: number;
};

// Newest first. Without a search the database does the counting and only
// hands over the rows that will be shown. A search looks across the pass,
// the house and the guard at once, which has to happen here, over every
// row in the period.
export async function searchLog(estateId: string, filter: LogFilter, limit = Infinity): Promise<LogResult> {
  const supabase = await createClient();
  const page = (from: number, to: number) =>
    visitsQuery(supabase, estateId, filter, VISIT_SELECT)
      .order("time_in", { ascending: false })
      .order("id")
      .range(from, to)
      .overrideTypes<VisitRow[], { merge: false }>();

  if (filter.q || limit === Infinity) {
    const matching = (await fetchAll<VisitRow>(page)).filter((row) => matchesSearch(row, filter.q));
    return {
      rows: matching.slice(0, limit),
      total: matching.length,
      turnedAway: matching.filter((row) => row.result === "denied").length,
    };
  }

  const [{ data, count, error }, { count: turnedAway, error: awayError }] = await Promise.all([
    page(0, limit - 1),
    visitsQuery(supabase, estateId, filter, "id", true).eq("result", "denied"),
  ]);
  if (error || awayError) throw new Error(`Could not load the log: ${(error ?? awayError)!.message}`);
  return { rows: data ?? [], total: count ?? 0, turnedAway: turnedAway ?? 0 };
}
