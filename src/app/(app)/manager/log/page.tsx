import { RealtimeRefresh } from "@/components/realtime-refresh";
import { TimedRefresh } from "@/components/timed-refresh";
import { requireProfile } from "@/lib/auth";
import { describeVisitRow } from "@/lib/gate-log";
import { formatHarareDateShort, harareNowTime, harareToday } from "@/lib/time";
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
  const { rows, total, turnedAway } = await searchLog(profile.estate_id, filter, showing);

  const count = (n: number) => n.toLocaleString("en-GB");
  const dates =
    filter.from === filter.to
      ? filter.from === today
        ? "today"
        : `on ${formatHarareDateShort(filter.from)}`
      : `from ${formatHarareDateShort(filter.from)} to ${filter.to === today ? "today" : formatHarareDateShort(filter.to)}`;
  const aboutNow = isAboutNow(filter.status);
  const summary = aboutNow
    ? `${count(total)} ${total === 1 ? "visitor" : "visitors"} ${filter.status === "overdue" ? "past their leaving time" : "inside now"}`
    : `${count(total)} ${total === 1 ? "visit" : "visits"} ${dates}`;
  const next = Math.min(STEP, total - rows.length);

  return (
    <>
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      {aboutNow ? <TimedRefresh /> : null}

      <PageHeader title="Visitor log" note="Everyone who has been to the gate, newest first.">
        <LogTabs />
      </PageHeader>

      <section className="rounded-[26px] bg-white px-2 pt-5 pb-2">
        <LogFilters filter={filter} today={today} />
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
          filter.q ? (
            <EmptyNote title="Nobody matches that">
              Try part of a name, a house or a number plate, or look further back.
            </EmptyNote>
          ) : aboutNow ? (
            <EmptyNote title={filter.status === "overdue" ? "Nobody is overdue" : "Nobody is inside"} />
          ) : (
            <EmptyNote title="No visits to show">Choose different dates, or show everyone.</EmptyNote>
          )
        ) : (
          <>
            <Visits visits={rows.map((row) => describeVisitRow(row, { today, time: harareNowTime() }))} showCode />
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
