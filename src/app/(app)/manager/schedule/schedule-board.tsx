"use client";

import { useState } from "react";
import { Moon, Plus, Sun } from "lucide-react";
import { SidePanel } from "@/components/side-panel";
import { DUTY_SHIFTS, DUTY_SHIFT_KEYS, type DutyShiftKey } from "@/lib/duty-schedule";
import { formatHarareDate, harareWeekdayShort } from "@/lib/time";
import { ShiftForm, type Guard, type ScheduleEntry } from "./shift-form";

type Panel = { open: boolean; form: number; entry?: ScheduleEntry; start: { date: string; shift: DutyShiftKey } };

const ICONS = { day: Sun, night: Moon };

// The week as it would hang on the guardhouse wall: a column per day, day
// shift over night shift, gaps showing as gaps. Where seven columns don't
// fit, the days stack instead.
export function ScheduleBoard({
  dates,
  entries,
  guards,
  today,
}: {
  dates: string[];
  entries: ScheduleEntry[];
  guards: Guard[];
  today: string;
}) {
  const [panel, setPanel] = useState<Panel>({ open: false, form: 0, start: { date: dates[0], shift: "day" } });
  const openPanel = (date: string, shift: DutyShiftKey, entry?: ScheduleEntry) =>
    setPanel((p) => ({ open: true, form: p.form + 1, entry, start: { date, shift } }));
  // A save can finish after its form was dismissed and another one opened, so
  // each form can only close the panel while it is still the one showing.
  const closePanel = () => setPanel((p) => (p.form === panel.form ? { ...p, open: false } : p));

  return (
    <>
      <ol className="grid gap-3 @4xl:grid-cols-7 @4xl:grid-rows-[auto_1fr_1fr] @4xl:gap-x-2 @4xl:gap-y-2">
        {dates.map((date) => {
          const isToday = date === today;
          return (
            <li
              key={date}
              aria-label={formatHarareDate(date)}
              className="grid grid-cols-2 gap-2 rounded-[26px] bg-card p-3 @4xl:row-span-3 @4xl:grid-cols-1 @4xl:grid-rows-subgrid @4xl:p-2"
            >
              <div className="col-span-2 flex items-center gap-2 px-1 pt-1 @4xl:col-span-1">
                <span className={`text-[15px] font-semibold ${date < today ? "text-navy/65" : ""}`}>
                  {harareWeekdayShort(date)}
                </span>
                <span
                  className={`flex h-8 min-w-8 items-center justify-center rounded-full px-1 text-[15px] font-semibold tabular-nums ${
                    isToday ? "bg-chosen text-chosen-ink" : "text-navy/65"
                  }`}
                >
                  {Number(date.slice(8))}
                </span>
                {isToday ? <span className="text-sm text-navy/65 @4xl:sr-only">Today</span> : null}
              </div>

              {DUTY_SHIFT_KEYS.map((shift) => {
                const Icon = ICONS[shift];
                const here = entries.filter((e) => e.duty_date === date && e.shift === shift);
                const covered = here.some((e) => e.status === "scheduled");
                return (
                  <div key={shift} className="flex min-h-28 flex-col gap-1.5 rounded-[18px] bg-paper p-2">
                    <p className="flex items-center gap-1.5 px-1 text-sm text-navy/65">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {DUTY_SHIFTS[shift].label}
                    </p>
                    {here.map((entry) => {
                      const cancelled = entry.status === "cancelled";
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => openPanel(date, shift, entry)}
                          className={`min-h-11 rounded-[14px] px-2.5 py-2 text-left text-[15px] leading-tight transition-transform duration-100 active:scale-[0.97] ${
                            cancelled ? "text-navy/65 ring-1 ring-navy/15 ring-inset" : "bg-solid font-semibold text-white"
                          }`}
                        >
                          <span className={cancelled ? "line-through" : ""}>{entry.guard_name}</span>
                          {cancelled ? <span className="block text-sm">Cancelled</span> : null}
                          {entry.note ? <span className={`mt-0.5 block text-sm font-normal ${cancelled ? "" : "text-white/80"}`}>{entry.note}</span> : null}
                        </button>
                      );
                    })}
                    {guards.length === 0 ? (
                      here.length === 0 ? <p className="px-1 text-[15px] text-navy/65">Unassigned</p> : null
                    ) : (
                      <button
                        type="button"
                        onClick={() => openPanel(date, shift)}
                        aria-label={`Add a guard to the ${DUTY_SHIFTS[shift].label.toLowerCase()} shift on ${formatHarareDate(date)}`}
                        className={`flex min-h-11 items-center justify-center gap-1 rounded-[14px] text-[15px] transition-[transform,background-color] duration-100 hover:bg-navy/7 active:scale-[0.97] ${
                          covered ? "text-navy/65" : "flex-1 border border-dashed border-navy/35 font-semibold"
                        }`}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {covered ? null : "Assign"}
                      </button>
                    )}
                  </div>
                );
              })}
            </li>
          );
        })}
      </ol>

      <SidePanel open={panel.open} onClose={closePanel} title={panel.entry ? "Edit shift" : "Assign a shift"}>
        <ShiftForm key={panel.form} entry={panel.entry} start={panel.start} guards={guards} onDone={closePanel} />
      </SidePanel>
    </>
  );
}
