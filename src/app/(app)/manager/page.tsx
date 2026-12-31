import Form from "next/form";
import Link from "next/link";
import { Download } from "lucide-react";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { SearchBox } from "@/components/search-box";
import { TimedRefresh } from "@/components/timed-refresh";
import { requireProfile } from "@/lib/auth";
import { DUTY_SHIFTS, type DutyShiftKey } from "@/lib/duty-schedule";
import { fetchAll } from "@/lib/fetch-all";
import { describeVisitRow, VISIT_SELECT, type VisitRow } from "@/lib/gate-log";
import { countUnassignedShifts, MONTH_DAYS, nextShift, summarisePeriods, type GateEvent } from "@/lib/overview";
import { loadInside } from "@/lib/log-query";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatTime12h, harareDayRangeUtc, harareNowTime, harareToday } from "@/lib/time";
import { minutesOverdue } from "@/lib/visit-times";
import { logHref } from "@/lib/log-filter";
import { Overdue } from "./overdue";
import { OnDuty, type OnDutyShift } from "./on-duty";
import { Overview } from "./overview";
import { EmptyNote } from "./page-header";
import { Visits } from "./visits";

const LATEST = 8;

type DutyRow = {
  duty_date: string;
  shift: DutyShiftKey;
  status: "scheduled" | "cancelled";
  guard: { full_name: string } | null;
};

export default async function ManagerHome() {
  const { profile } = await requireProfile();
  const supabase = await createClient();
  const now = { today: harareToday(), time: harareNowTime() };
  const comingDays = Array.from({ length: 7 }, (_, i) => addDays(now.today, i));

  const [inside, events, latest, openShifts, duty] = await Promise.all([
    loadInside(profile.estate_id),
    fetchAll<GateEvent & { id: string }>((from, to) =>
      supabase
        .from("entry_log")
        .select("id, time_in, result, reason, exit_confirmed_at, exit_only, expected_out_at", { count: "exact" })
        .eq("estate_id", profile.estate_id)
        .gte("time_in", harareDayRangeUtc(addDays(now.today, -(MONTH_DAYS - 1))).start)
        .lt("time_in", harareDayRangeUtc(now.today).end)
        .order("time_in", { ascending: false })
        .order("id")
        .range(from, to)
        .overrideTypes<(GateEvent & { id: string })[], { merge: false }>(),
    ),
    supabase
      .from("entry_log")
      .select(VISIT_SELECT)
      .eq("estate_id", profile.estate_id)
      .order("time_in", { ascending: false })
      .limit(LATEST)
      .overrideTypes<VisitRow[], { merge: false }>(),
    supabase
      .from("shifts")
      .select("id, started_at, guard:profiles(full_name, avatar_url, phone)")
      .eq("estate_id", profile.estate_id)
      .is("ended_at", null)
      .order("started_at", { ascending: true })
      .overrideTypes<OnDutyShift[], { merge: false }>(),
    supabase
      .from("duty_schedule")
      .select("duty_date, shift, status, guard:profiles!duty_schedule_guard_id_fkey(full_name)")
      .eq("estate_id", profile.estate_id)
      .gte("duty_date", comingDays[0])
      .lte("duty_date", comingDays[6])
      .overrideTypes<DutyRow[], { merge: false }>(),
  ]);

  // "Nobody on duty" or "no visits" must never be what a failed query looks like.
  const failed = latest.error ?? openShifts.error ?? duty.error;
  if (failed) throw new Error(`Could not load the overview: ${failed.message}`);

  const visits = (latest.data ?? []).map((row) => describeVisitRow(row, now));
  const overdue = inside
    .filter((row) => minutesOverdue(row, now) > 0)
    .map((row) => ({ ...describeVisitRow(row, now), resident: row.pass?.resident ?? row.approver }));
  const roster = duty.data ?? [];
  const next = nextShift(now);
  const shift = DUTY_SHIFTS[next.shift];
  const day = next.date === now.today ? "" : " tomorrow";

  return (
    <>
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      <TimedRefresh />

      <Overview
        date={new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(
          new Date(`${now.today}T00:00:00Z`),
        )}
        periods={summarisePeriods(events, now)}
        inside={inside.length}
        overdue={overdue.length}
        unassigned={countUnassignedShifts(comingDays, roster, now)}
      >
        <OnDuty
          shifts={openShifts.data ?? []}
          today={now.today}
          next={{
            shift: next.shift,
            starts: `${shift.label} shift from ${formatTime12h(shift.start)}${day}`,
            guards: roster
              .filter((d) => d.duty_date === next.date && d.shift === next.shift && d.status === "scheduled")
              .map((d) => d.guard?.full_name ?? "Unknown guard"),
          }}
        />
      </Overview>

      {overdue.length > 0 ? <Overdue visits={overdue} /> : null}

      <section className="rounded-[26px] bg-card px-2 pt-5 pb-2">
        <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
          <h2 className="flex-[1_0_160px] text-lg font-semibold">Latest at the gate</h2>
          <Form action="/manager/log" className="w-full sm:w-72">
            <SearchBox name="q" label="Search the visitor log" placeholder="Name, house, plate or code" />
          </Form>
          <a
            href={logHref({}, "/manager/log/export")}
            aria-label="Download the last 30 days as a spreadsheet"
            className="flex h-11 items-center gap-2 rounded-full bg-solid px-4.5 text-[15px] font-semibold text-white transition-transform duration-100 active:scale-[0.98]"
          >
            <Download className="h-[17px] w-[17px]" aria-hidden="true" />
            Download
          </a>
        </div>
        {visits.length === 0 ? (
          <EmptyNote title="Nobody has been to the gate yet">
            Each visitor a guard lets in or turns away will show up here straight away.
          </EmptyNote>
        ) : (
          <>
            <Visits visits={visits} />
            <Link
              href="/manager/log"
              className="mx-2 flex h-12 items-center justify-center rounded-full text-[15px] font-semibold text-success hover:bg-navy/5"
            >
              Open the visitor log
            </Link>
          </>
        )}
      </section>
    </>
  );
}
