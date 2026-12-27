import { redirect } from "next/navigation";
import { Car, Phone } from "lucide-react";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { requireProfile } from "@/lib/auth";
import { describeGateLogRow, GATE_LOG_SELECT, type GateLogEntry, type GateLogRow } from "@/lib/gate-log";
import { getTodayShift } from "@/lib/shifts";
import { createClient } from "@/lib/supabase/server";
import { formatHarareClockTime, harareDayRangeUtc, harareToday } from "@/lib/time";
import { GateLogIcon } from "../last-checks";

const SHIFT_LOG_PREVIEW_COUNT = 6;

function LogList({ entries }: { entries: GateLogEntry[] }) {
  return (
    <ul className="divide-y divide-navy/10">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 py-4 md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.1fr)]"
        >
          <GateLogIcon allowed={entry.allowed} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold leading-snug">{entry.name}</p>
            <p className="truncate text-[15px] text-navy/65">
              {entry.house}
              {entry.manual ? " · By phone" : ""}
            </p>
          </div>
          <div className="col-start-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-navy/65 md:col-start-auto md:flex-col">
            {entry.phone ? (
              <p className="flex items-center gap-1.5">
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                {entry.phone}
              </p>
            ) : null}
            {entry.plate ? (
              <p className="flex items-center gap-1.5">
                <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
                {entry.plate}
              </p>
            ) : null}
          </div>
          <div className="col-start-2 text-[15px] md:col-start-auto md:text-right">
            <p className="font-medium">{entry.outcome}</p>
            {entry.reason ? <p className="text-danger">{entry.reason}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <dd className="text-4xl font-semibold leading-none tracking-[-0.03em] tabular-nums">{value}</dd>
      <dt className="mt-1.5 text-[15px] text-navy/65">{label}</dt>
    </div>
  );
}

export default async function ShiftLogPage() {
  const { profile } = await requireProfile();
  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  // A guard's shift log covers today's Harare calendar day, however many
  // times they've signed in and out since midnight - not just their most
  // recent sign-in, which would otherwise hide earlier logs from the same
  // day. It resets automatically the moment a new day starts.
  const { start: dayStart, end: dayEnd } = harareDayRangeUtc(harareToday());
  const today = await getTodayShift(profile.id);
  const shift = today.ok ? today.shift : null;

  let entries: GateLogEntry[] = [];
  let failed = !today.ok;
  if (shift) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("entry_log")
      .select(GATE_LOG_SELECT)
      .eq("estate_id", profile.estate_id)
      .eq("guard_id", profile.id)
      .gte("time_in", dayStart)
      .lt("time_in", dayEnd)
      .order("time_in", { ascending: false });
    if (error) {
      console.error("shift log query failed", error);
      failed = true;
    }
    entries = ((data ?? []) as unknown as GateLogRow[]).map(describeGateLogRow);
  }

  const latest = entries.slice(0, SHIFT_LOG_PREVIEW_COUNT);
  const earlier = entries.slice(SHIFT_LOG_PREVIEW_COUNT);
  const allowedCount = entries.filter((e) => e.allowed).length;

  return (
    <section className="flex flex-1 flex-col rounded-[32px] bg-white p-6 split:px-9 split:py-8">
      <RealtimeRefresh table="entry_log" filter={`guard_id=eq.${profile.id}`} />

      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] split:text-[40px]">My shift log</h1>
          <p className="mt-2 text-base text-navy/65">
            {!shift
              ? failed
                ? "Today's shift couldn't be loaded"
                : "No shift recorded yet today"
              : shift.endedAt
                ? `Today's shift: ${formatHarareClockTime(shift.startedAt)} to ${formatHarareClockTime(shift.endedAt)}`
                : `On duty today since ${formatHarareClockTime(shift.startedAt)}`}
          </p>
        </div>
        {entries.length > 0 ? (
          <dl className="flex gap-8">
            <Stat value={allowedCount} label="Let through" />
            <Stat value={entries.length - allowedCount} label="Turned away" />
          </dl>
        ) : null}
      </div>

      {failed ? (
        <p role="alert" className="mt-6 rounded-[20px] bg-danger/10 px-5 py-4 text-base font-medium text-danger">
          Couldn&apos;t load your shift log. Refresh the page to try again.
        </p>
      ) : entries.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
          <p className="text-xl font-semibold">{shift ? "No codes checked yet today" : "Your shift starts when you sign in"}</p>
          <p className="mt-1.5 text-base text-navy/65">Everyone you let in or turn away will be listed here.</p>
        </div>
      ) : (
        <div className="mt-4">
          <LogList entries={latest} />
          {earlier.length > 0 ? (
            <details className="group border-t border-navy/10">
              <summary className="flex h-14 cursor-pointer list-none items-center text-base font-semibold text-success [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show {earlier.length} earlier</span>
                <span className="hidden group-open:inline">Hide earlier</span>
              </summary>
              <LogList entries={earlier} />
            </details>
          ) : null}
        </div>
      )}
    </section>
  );
}
