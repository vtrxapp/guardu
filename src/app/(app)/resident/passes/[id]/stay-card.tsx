"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/button";
import { useToast } from "@/components/toast-provider";
import { firstName, keepTimesTogether, moment } from "@/lib/visitors";
import { extendVisit } from "../../actions";
import { DateTile, TimeTile } from "../../schedule-fields";

const LONGER = [
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
];

const chip =
  "flex h-12 flex-auto items-center justify-center rounded-full bg-well px-3 text-base font-semibold whitespace-nowrap transition-transform duration-100 active:scale-95 disabled:opacity-60";

// For someone inside: when they're due to leave, and letting them stay longer.
export function StayCard({
  entryLogId,
  visitorName,
  due,
  dueDate,
  overdue,
  today,
}: {
  entryLogId: string;
  visitorName: string;
  /** e.g. "2 PM" or "tomorrow, 9 AM". */
  due: string;
  dueDate: string;
  overdue: string | null;
  today: string;
}) {
  const [picking, setPicking] = useState(false);
  const [date, setDate] = useState(dueDate < today ? today : dueDate);
  const [time, setTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();
  const who = firstName(visitorName);

  function extend(input: Parameters<typeof extendVisit>[1]) {
    setError(null);
    startTransition(async () => {
      const res = await extendVisit(entryLogId, input);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      showToast("success", keepTimesTogether(`${who} can stay until ${moment(res.until, today)}`));
      setPicking(false);
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-[32px] bg-card p-5">
      <div>
        <h2 className="text-[19px] font-semibold">
          {keepTimesTogether(overdue ? `${who} was due to leave ${due}` : `${who} leaves by ${due}`)}
        </h2>
        <p className="mt-1 text-base leading-snug text-navy/75">
          {overdue
            ? `That's ${overdue} ago. If it's fine, give them longer so the gate knows.`
            : "Staying longer? The gate sees the new time straight away."}
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-base font-medium text-danger">
          {error}
        </p>
      ) : null}
      {picking ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            extend({ date, time });
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <DateTile tone="stone" label="Leaving on" value={date} onChange={setDate} today={today} min={today} />
            <TimeTile tone="stone" label="Leaving by" value={time} onChange={setTime} />
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={pending} onClick={() => setPicking(false)}>
              Not now
            </Button>
            <Button type="submit" variant="secondary" loading={pending} loadingText="Saving...">
              Save
            </Button>
          </div>
        </form>
      ) : (
        <div role="group" aria-label={`Let ${who} stay longer by`} className="flex flex-wrap gap-1.5">
          {LONGER.map(({ minutes, label }) => (
            <button key={minutes} type="button" disabled={pending} onClick={() => extend({ minutes })} className={chip}>
              +{label}
            </button>
          ))}
          <button type="button" disabled={pending} onClick={() => setPicking(true)} className={chip}>
            Pick a time
          </button>
        </div>
      )}
    </section>
  );
}
