"use client";

import type { ReactNode } from "react";
import { addDays } from "@/lib/time";
import { relativeDay } from "@/lib/visitors";

// The tiles a visit's days and times are set in: a small label over a large
// value, big enough to tap. `on` is the colour of what they sit on.
type Tone = "white" | "stone";

const tile = (tone: Tone) =>
  `relative flex min-h-16 min-w-0 flex-col justify-center rounded-[20px] px-4 py-2 focus-within:ring-2 focus-within:ring-navy ${
    tone === "white" ? "bg-card" : "bg-well"
  }`;
const value = "w-full min-w-0 bg-transparent text-[17px] font-medium outline-none";

function TileLabel({ children }: { children: ReactNode }) {
  return <span className="text-[13px] leading-tight text-navy/65">{children}</span>;
}

export function TimeTile({
  label,
  value: time,
  onChange,
  tone = "white",
}: {
  label: string;
  value: string;
  onChange: (time: string) => void;
  tone?: Tone;
}) {
  return (
    <label className={tile(tone)}>
      <TileLabel>{label}</TileLabel>
      <input type="time" required value={time} onChange={(e) => onChange(e.target.value)} className={value} />
    </label>
  );
}

// The phone's own date picker, reading "Tomorrow" or "Tue 5 Jan 2027" rather
// than whichever way round that phone writes a date.
export function DateTile({
  label,
  value: date,
  onChange,
  today,
  min,
  sameAs,
  tone = "white",
}: {
  label: string;
  value: string;
  onChange: (date: string) => void;
  today: string;
  min?: string;
  /** Another day to read as "The same day", for when they leave. */
  sameAs?: string;
  tone?: Tone;
}) {
  const shown = !date
    ? "Choose a day"
    : date === sameAs
      ? "The same day"
      : sameAs && date === addDays(sameAs, 1)
        ? `The next day, ${relativeDay(date, today)}`
        : relativeDay(date, today);
  return (
    <label className={tile(tone)}>
      <TileLabel>{label}</TileLabel>
      <span aria-hidden="true" className={`text-[17px] font-medium ${date ? "" : "text-navy/65"}`}>
        {shown}
      </span>
      <input
        type="date"
        required
        value={date}
        min={min}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          // With a mouse, only the browser's small icon opens the calendar.
          try {
            e.currentTarget.showPicker?.();
          } catch {
            // Not allowed here (or already open); typing the date still works.
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
