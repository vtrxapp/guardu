import { fetchAll } from "@/lib/fetch-all";
import { latestFirst, matchesSearch, VISIT_SELECT, type VisitRow } from "@/lib/gate-log";
import { createClient } from "@/lib/supabase/server";
import { addDays, harareDayRangeUtc, harareToday } from "@/lib/time";
import { arrivedWhen } from "@/lib/visit-times";
import { isAboutNow, type LogFilter, type LogStatus } from "@/lib/log-filter";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Early and late are worked out from two times on the same row, which the
// database can't compare for us, so those are narrowed down afterwards.
const isWorkedOut = (status: LogStatus) => status === "early" || status === "late";

const isAboutLeaving = (status: LogStatus) => status === "left" || status === "nocode" || status === "reported";

type Narrowing = Partial<LogFilter> & Pick<LogFilter, "status">;

function visitsQuery(supabase: Supabase, estateId: string, filter: Narrowing, select: string, head = false) {
  let query = supabase.from("entry_log").select(select, { count: "exact", head }).eq("estate_id", estateId);
  if (filter.from && filter.to && !isAboutNow(filter.status)) {
    const { start } = harareDayRangeUtc(filter.from);
    const { end } = harareDayRangeUtc(filter.to);
    const during = (column: string) => `and(${column}.gte."${start}",${column}.lt."${end}")`;
    // Someone who came yesterday and left today belongs to both days.
    query = query.or(
      isAboutLeaving(filter.status)
        ? during("exit_confirmed_at")
        : filter.status
          ? during("time_in")
          : `${during("time_in")},${during("exit_confirmed_at")}`,
    );
  }
  if (filter.house) query = query.eq("house_id", filter.house);
  if (filter.guard) query = query.eq("guard_id", filter.guard);
  if (filter.by === "code") query = query.not("pass_id", "is", null);
  if (filter.by === "phone") query = query.is("pass_id", null).not("visitor_name", "is", null);

  const recent = harareDayRangeUtc(addDays(harareToday(), -1)).start;
  const arrivals = () => query.eq("result", "allowed").eq("exit_only", false);
  switch (filter.status) {
    case "in":
      return arrivals();
    // Inside and "no exit logged" follow isInside in lib/overview.ts.
    case "inside":
      return arrivals()
        .is("exit_confirmed_at", null)
        .or(`expected_from.not.is.null,time_in.gte."${recent}"`);
    case "open":
      return arrivals().is("exit_confirmed_at", null).is("expected_from", null).lt("time_in", recent);
    case "early":
    case "late":
      return arrivals().not("expected_from", "is", null);
    case "nocode":
      return arrivals().eq("exit_how", "guard");
    case "reported":
      return arrivals().eq("exit_how", "resident");
    case "left":
      return query.not("exit_confirmed_at", "is", null);
    case "away":
      return query.eq("result", "denied");
    default:
      return query;
  }
}

// The visits something happened to most recently. The database can't sort by
// "whichever is later, coming or leaving", so this asks for the latest of
// each: the ones wanted are always among them.
async function readLatest(supabase: Supabase, estateId: string, filter: Narrowing, limit: number) {
  const latest = (column: "time_in" | "exit_confirmed_at") =>
    visitsQuery(supabase, estateId, filter, VISIT_SELECT)
      .not(column, "is", null)
      .order(column, { ascending: false })
      .order("id")
      .limit(limit)
      .overrideTypes<VisitRow[], { merge: false }>();
  const [came, left] = await Promise.all([latest("time_in"), latest("exit_confirmed_at")]);
  const failed = came.error ?? left.error;
  if (failed) throw new Error(`Could not load the log: ${failed.message}`);

  const byId = new Map([...(came.data ?? []), ...(left.data ?? [])].map((row) => [row.id, row]));
  return { rows: [...byId.values()].sort(latestFirst).slice(0, limit), total: came.count ?? 0 };
}

// The last few things that happened at the gate, whenever that was.
export async function loadLatest(estateId: string, limit: number): Promise<VisitRow[]> {
  return (await readLatest(await createClient(), estateId, { status: "" }, limit)).rows;
}

export type LogResult = {
  rows: VisitRow[];
  /** Everything that matches, however many rows were asked for. */
  total: number;
  turnedAway: number;
};

// Whatever happened last comes first. Without a search the database does the
// counting and only hands over the rows that will be shown. A search looks
// across the pass, the house and the guard at once, which has to happen
// here, over every row in the period.
export async function searchLog(estateId: string, filter: LogFilter, limit = Infinity): Promise<LogResult> {
  const supabase = await createClient();

  if (filter.q || limit === Infinity || isWorkedOut(filter.status)) {
    const everything = await fetchAll<VisitRow>((from, to) =>
      visitsQuery(supabase, estateId, filter, VISIT_SELECT)
        .order("time_in", { ascending: false })
        .order("id")
        .range(from, to)
        .overrideTypes<VisitRow[], { merge: false }>(),
    );
    const matching = everything
      .filter(
        (row) =>
          matchesSearch(row, filter.q) && (!isWorkedOut(filter.status) || arrivedWhen(row)?.kind === filter.status),
      )
      .sort(latestFirst);
    return {
      rows: matching.slice(0, limit),
      total: matching.length,
      turnedAway: matching.filter((row) => row.result === "denied").length,
    };
  }

  const [latest, { count: turnedAway, error }] = await Promise.all([
    readLatest(supabase, estateId, filter, limit),
    visitsQuery(supabase, estateId, filter, "id", true).eq("result", "denied"),
  ]);
  if (error) throw new Error(`Could not load the log: ${error.message}`);
  return { ...latest, turnedAway: turnedAway ?? 0 };
}

type Contact = { full_name: string; phone: string | null };
export type InsideRow = VisitRow & {
  /** Who agreed to a visit that came without a code. */
  approver: Contact | null;
  pass: (NonNullable<VisitRow["pass"]> & { resident: Contact | null }) | null;
};

const CONTACT = "full_name, phone";
const INSIDE_SELECT = `${VISIT_SELECT.replace(
  "pass:visitor_passes(",
  `pass:visitor_passes(resident:profiles!visitor_passes_resident_id_fkey(${CONTACT}), `,
)}, approver:profiles!entry_log_approved_by_fkey(${CONTACT})`;

// Everyone inside right now and who to ring about them, longest there first.
export async function loadInside(estateId: string): Promise<InsideRow[]> {
  const supabase = await createClient();
  return fetchAll<InsideRow>((from, to) =>
    visitsQuery(supabase, estateId, { status: "inside" }, INSIDE_SELECT)
      .order("time_in", { ascending: true })
      .order("id")
      .range(from, to)
      .overrideTypes<InsideRow[], { merge: false }>(),
  );
}

// Visitors a resident has said were already gone, newest first.
async function loadSaidLeft(estateId: string, since: string): Promise<InsideRow[]> {
  const supabase = await createClient();
  return fetchAll<InsideRow>((from, to) =>
    supabase
      .from("entry_log")
      .select(INSIDE_SELECT, { count: "exact" })
      .eq("estate_id", estateId)
      .eq("exit_how", "resident")
      .gte("exit_confirmed_at", since)
      .order("exit_confirmed_at", { ascending: false })
      .order("id")
      .range(from, to)
      .overrideTypes<InsideRow[], { merge: false }>(),
  );
}

const anHourAgo = () => new Date(Date.now() - 60 * 60_000).toISOString();

// Only the last hour's, for the note on the gate screen.
export const loadJustSaidLeft = (estateId: string) => loadSaidLeft(estateId, anHourAgo());

// Today's, and always everyone that note counts, even just after midnight.
export const loadSaidLeftToday = (estateId: string) =>
  loadSaidLeft(estateId, [harareDayRangeUtc(harareToday()).start, anHourAgo()].sort()[0]);
