import { redirect } from "next/navigation";
import { Moon, ShieldAlert, Sun } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DUTY_SHIFTS, type DutyShiftKey } from "@/lib/duty-schedule";
import { formatHarareDateShort, formatTime12h, harareToday, harareWeekdayLong } from "@/lib/time";

type ScheduleRow = {
  id: string;
  duty_date: string;
  shift: DutyShiftKey;
  status: "scheduled" | "cancelled";
  note: string | null;
};

export default async function GuardSchedulePage() {
  const { profile } = await requireProfile();
  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  const supabase = await createClient();
  const today = harareToday();
  const { data, error } = await supabase
    .from("duty_schedule")
    .select("id, duty_date, shift, status, note")
    .eq("guard_id", profile.id)
    .gte("duty_date", today)
    .order("duty_date", { ascending: true })
    .order("shift", { ascending: true });

  if (error) {
    console.error("duty_schedule query failed", error);
  }

  // A failed query must never be treated as "nothing scheduled" - that
  // tells the guard they're free when assignments may well exist.
  const upcoming = error ? [] : ((data ?? []) as ScheduleRow[]);

  return (
    <section className="flex flex-1 flex-col rounded-[32px] bg-card p-6 split:px-9 split:py-8">
      <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] split:text-[40px]">My schedule</h1>
      <p className="mt-2 text-base text-navy/65">Your shifts from today onwards</p>

      {error ? (
        <p role="alert" className="mt-6 rounded-[20px] bg-danger/10 px-5 py-4 text-base font-medium text-danger">
          Couldn&apos;t load your schedule. Refresh the page to try again.
        </p>
      ) : upcoming.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
          <p className="text-xl font-semibold">No upcoming shifts scheduled yet</p>
          <p className="mt-1.5 text-base text-navy/65">Your estate manager will add them here.</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-navy/10">
          {upcoming.map((row) => {
            const shift = DUTY_SHIFTS[row.shift];
            const cancelled = row.status === "cancelled";
            const Icon = row.shift === "day" ? Sun : Moon;
            return (
              <li key={row.id} className="flex items-center gap-4 py-4">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                    row.shift === "day" ? "bg-well text-navy" : "bg-solid text-white"
                  } ${cancelled ? "opacity-40" : ""}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-lg font-semibold leading-snug ${cancelled ? "text-navy/60 line-through" : ""}`}>
                    {row.duty_date === today ? "Today" : harareWeekdayLong(row.duty_date)},{" "}
                    {formatHarareDateShort(row.duty_date)}
                  </p>
                  <p className="text-[15px] text-navy/65">
                    {shift.label} shift, {formatTime12h(shift.start)} to {formatTime12h(shift.end)}
                  </p>
                  {row.note ? <p className="text-[15px] text-navy/65">{row.note}</p> : null}
                </div>
                <span
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                    cancelled ? "bg-danger/10 text-danger" : row.duty_date === today ? "bg-accent text-ink" : "bg-well text-navy"
                  }`}
                >
                  {cancelled ? <ShieldAlert className="h-4 w-4" aria-hidden="true" /> : null}
                  {cancelled ? "Cancelled" : "On duty"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
