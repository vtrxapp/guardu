"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Segmented } from "@/components/segmented";
import type { Period, PeriodSummary } from "@/lib/overview";
import { ArrivalsChart } from "./arrivals-chart";
import { logHref, type LogFilter } from "@/lib/log-filter";
import { PageHeader } from "./page-header";

const PERIODS: { value: Period; label: string; so: string; chart: string }[] = [
  { value: "today", label: "Today", so: "so far today", chart: "Arrivals today, every two hours" },
  { value: "week", label: "7 days", so: "last 7 days", chart: "Arrivals each day" },
  { value: "month", label: "4 weeks", so: "last 4 weeks", chart: "Arrivals each week, by week ending" },
];

function Stat({
  label,
  value,
  note,
  href,
  className = "bg-card",
}: {
  label: string;
  value: number;
  note: string;
  href: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`flex min-h-[136px] flex-col justify-between gap-4 rounded-[26px] px-5 py-5 transition-transform duration-100 active:scale-[0.98] ${className}`}
    >
      <span className="text-[15px] font-medium">{label}</span>
      {/* Stacked until there is room to spare: letting it wrap by itself made
          the page jump when the font arrived. */}
      <span className="flex flex-col gap-1 @3xl:flex-row @3xl:flex-wrap @3xl:items-end @3xl:justify-between @3xl:gap-x-2.5">
        <strong className="text-[clamp(2.25rem,12cqi,3.25rem)] leading-[0.95] font-semibold tracking-[-0.045em] tabular-nums @3xl:text-[52px]">
          {value}
        </strong>
        <span className="max-w-[8.5rem] text-sm leading-[1.3] @3xl:text-right">{note}</span>
      </span>
    </Link>
  );
}

// The part of the overview that follows the period switch. All three
// periods arrive together, so switching never waits for anything.
export function Overview({
  date,
  periods,
  inside,
  overdue,
  unassigned,
  children,
}: {
  date: string;
  periods: Record<Period, PeriodSummary>;
  inside: number;
  overdue: number;
  unassigned: number;
  /** Who's on duty, beside the chart. */
  children: ReactNode;
}) {
  const [period, setPeriod] = useState<Period>("week");
  const now = periods[period];
  const words = PERIODS.find((p) => p.value === period)!;
  const log = (status: LogFilter["status"]) => logHref({ from: now.from, to: now.to, status });

  return (
    <>
      <PageHeader title="Overview" note={date}>
        <div className="w-full sm:w-80">
          <Segmented label="Period" options={PERIODS} value={period} onChange={setPeriod} size="sm" />
        </div>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        <Stat
          label="Inside now"
          value={inside}
          note={overdue > 0 ? `${overdue} past their leaving time` : "nobody overdue"}
          href={logHref({ status: "inside" })}
          className="bg-solid text-white"
        />
        <Stat label="Arrivals" value={now.arrivals} note={words.so} href={log("in")} className="bg-accent text-ink" />
        <Stat
          label="Turned away"
          value={now.turnedAway}
          note={`${now.wrongCodes} wrong ${now.wrongCodes === 1 ? "code" : "codes"}`}
          href={log("away")}
        />
        <Stat label="Unassigned shifts" value={unassigned} note="next 7 days" href="/manager/schedule" />
      </div>

      <div className="grid gap-3 @3xl:grid-cols-3">
        <ArrivalsChart key={`${period} ${now.from}`} title={words.chart} points={now.points} />
        {children}
      </div>
    </>
  );
}
