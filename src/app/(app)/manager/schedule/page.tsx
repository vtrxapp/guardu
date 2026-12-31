import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildScheduleShareText, shiftByWeek, shiftHours, weekDatesContaining, type DutyShiftKey } from "@/lib/duty-schedule";
import { harareDateOf, harareToday } from "@/lib/time";
import { EmptyNote, PageHeader } from "../page-header";
import { ScheduleBoard } from "./schedule-board";
import { ShareScheduleButton } from "./share-schedule-button";
import type { ScheduleEntry } from "./shift-form";

// Shape AND real-calendar-date validity: "2026-02-30" passes a shape-only
// regex and silently rolls over to March 2 (JS Date normalizes out-of-
// range days), landing the manager on the wrong week with no indication
// anything was off. Round-tripping through harareDateOf catches that.
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && harareDateOf(parsed) === value;
}

// "21 to 27 December", or "28 December to 3 January".
function describeWeek(start: string, end: string): string {
  const day = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", ...options }).format(new Date(`${date}T00:00:00Z`));
  return `${day(start, start.slice(0, 7) === end.slice(0, 7) ? {} : { month: "long" })} to ${day(end, { month: "long" })}`;
}

const weekButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white transition-transform duration-100 active:scale-95";

type ScheduleRow = {
  id: string;
  guard_id: string;
  duty_date: string;
  shift: DutyShiftKey;
  status: "scheduled" | "cancelled";
  note: string | null;
  guard: { full_name: string } | null;
};

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { profile, estateName } = await requireProfile();
  const { week } = await searchParams;

  const today = harareToday();
  const anchor = week && isValidIsoDate(week) ? week : today;
  const dates = weekDatesContaining(anchor);
  const weekStart = dates[0];
  const weekEnd = dates[6];

  const supabase = await createClient();
  const [
    { data: guards, error: guardsError },
    { data: entries, error: entriesError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("estate_id", profile.estate_id)
      .eq("role", "guard")
      .is("deactivated_at", null)
      .order("full_name"),
    supabase
      .from("duty_schedule")
      // duty_schedule has two foreign keys into profiles (guard_id and
      // created_by), so the embed needs an explicit hint - left ambiguous,
      // PostgREST errors the whole query and every shift would silently
      // render as "Unassigned".
      .select("id, guard_id, duty_date, shift, status, note, guard:profiles!duty_schedule_guard_id_fkey(full_name)")
      .eq("estate_id", profile.estate_id)
      .gte("duty_date", weekStart)
      .lte("duty_date", weekEnd)
      .order("duty_date")
      .order("shift"),
  ]);

  // A failed query must never look like "no guards" or "no shifts": the
  // week would read as unassigned, and sharing it would tell everyone so.
  const failed = guardsError ?? entriesError;
  if (failed) throw new Error(`Could not load the duty schedule: ${failed.message}`);

  const guardList = guards ?? [];
  const entryList: ScheduleEntry[] = ((entries ?? []) as unknown as ScheduleRow[]).map(({ guard, ...row }) => ({
    ...row,
    guard_name: guard?.full_name ?? "Unknown guard",
  }));
  const thisWeek = dates.includes(today);

  return (
    <>
      <PageHeader title="Duty schedule" note={`Day shift ${shiftHours("day")}, night shift ${shiftHours("night")}.`}>
        <ShareScheduleButton text={buildScheduleShareText(estateName, dates, entryList)} />
      </PageHeader>

      <div className="flex items-center gap-2">
        <Link href={`/manager/schedule?week=${shiftByWeek(weekStart, -1)}`} aria-label="Previous week" className={weekButton}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <Link href={`/manager/schedule?week=${shiftByWeek(weekStart, 1)}`} aria-label="Next week" className={weekButton}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Link>
        <h2 className="min-w-0 flex-1 pl-1.5 text-lg font-semibold">
          {thisWeek ? "This week, " : ""}
          {describeWeek(weekStart, weekEnd)}
        </h2>
        {thisWeek ? null : (
          <Link
            href="/manager/schedule"
            className="flex h-11 items-center rounded-full bg-white px-4 text-[15px] font-semibold transition-transform duration-100 active:scale-95"
          >
            This week
          </Link>
        )}
      </div>

      {guardList.length === 0 ? (
        <section className="rounded-[26px] bg-white">
          <EmptyNote title="No guards to schedule yet">
            <Link href="/manager/guards" className="font-semibold text-success underline">
              Add your guards
            </Link>{" "}
            and you can plan their shifts here.
          </EmptyNote>
        </section>
      ) : null}
      <ScheduleBoard key={weekStart} dates={dates} entries={entryList} guards={guardList} today={today} />
    </>
  );
}
