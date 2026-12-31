import { RealtimeRefresh } from "@/components/realtime-refresh";
import { requireProfile } from "@/lib/auth";
import { fetchAll } from "@/lib/fetch-all";
import { describeVisitRow } from "@/lib/gate-log";
import { createClient } from "@/lib/supabase/server";
import { formatHarareDateShort, harareToday } from "@/lib/time";
import { EmptyNote, PageHeader } from "../page-header";
import { Visits } from "../visits";
import { isAboutNow, logHref, readLogFilter } from "@/lib/log-filter";
import { LogTabs } from "./log-tabs";
import { LogFilters } from "./log-filters";
import { searchLog } from "@/lib/log-query";
import { ShowMore } from "./show-more";

const STEP = 50;

export default async function LogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profile } = await requireProfile();
  const params = await searchParams;
  const get = (name: string) => [params[name]].flat()[0];

  const today = harareToday();
  const filter = readLogFilter(get);
  const showing = Math.max(STEP, Math.min(Number(get("show")) || STEP, 1000));
  const supabase = await createClient();
  const [{ rows, total, turnedAway }, houses, guards] = await Promise.all([
    searchLog(profile.estate_id, filter, showing),
    fetchAll((from, to) =>
      supabase
        .from("houses")
        .select("id, label", { count: "exact" })
        .eq("estate_id", profile.estate_id)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from("profiles")
        .select("id, full_name, deactivated_at", { count: "exact" })
        .eq("estate_id", profile.estate_id)
        .eq("role", "guard")
        .order("full_name")
        .order("id")
        .range(from, to),
    ),
  ]);

  const count = (n: number) => n.toLocaleString("en-GB");
  const dates =
    filter.from === filter.to
      ? filter.from === today
        ? "today"
        : `on ${formatHarareDateShort(filter.from)}`
      : `from ${formatHarareDateShort(filter.from)} to ${filter.to === today ? "today" : formatHarareDateShort(filter.to)}`;
  const aboutNow = isAboutNow(filter.status);
  const summary = aboutNow
    ? `${count(total)} ${total === 1 ? "visitor" : "visitors"} inside now`
    : `${count(total)} ${total === 1 ? "visit" : "visits"} ${dates}`;
  const narrowed = Boolean(filter.q || filter.house || filter.guard || filter.by);
  const next = Math.min(STEP, total - rows.length);

  return (
    <>
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />

      <PageHeader title="Visitor log" note="Everyone who has been to the gate, latest first.">
        <LogTabs />
      </PageHeader>

      <section className="rounded-[26px] bg-card px-2 pt-5 pb-2">
        <LogFilters
          filter={filter}
          today={today}
          // So that 2 Acacia Close comes before 10 Acacia Close.
          houses={houses.sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }))}
          // Guards who have left the job still have visits in the log.
          guards={guards.map((g) => ({ id: g.id, label: g.deactivated_at ? `${g.full_name} (removed)` : g.full_name }))}
        />
        <p role="status" className="px-4 pb-3 text-[15px]">
          <strong className="font-semibold">{summary}</strong>
          {!filter.status && turnedAway > 0 ? (
            // Its own line on a phone, where it only sometimes fits beside the rest.
            <span className="block text-navy/65 sm:inline">
              <span className="hidden sm:inline">, </span>
              {count(turnedAway)} turned away
            </span>
          ) : null}
        </p>

        {rows.length === 0 ? (
          narrowed ? (
            <EmptyNote title="Nobody matches that">
              Try fewer filters or part of a name, or look further back.
            </EmptyNote>
          ) : aboutNow ? (
            <EmptyNote title="Nobody is inside" />
          ) : (
            <EmptyNote title="No visits to show">Choose different dates, or show everyone.</EmptyNote>
          )
        ) : (
          <>
            <Visits visits={rows.map((row) => describeVisitRow(row, today))} />
            {next > 0 && showing < 1000 ? (
              <ShowMore
                href={`${logHref(filter)}&show=${showing + STEP}`}
                label={`Show ${next} more of ${count(total - rows.length)}`}
              />
            ) : next > 0 ? (
              <p className="px-4 py-4 text-center text-[15px] text-navy/65">
                Showing the latest {count(rows.length)}. Choose fewer days, or use Download to get them all.
              </p>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
