import Link from "next/link";
import { Moon, Phone, Sun } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { DutyShiftKey } from "@/lib/duty-schedule";
import { formatHarareClockTime, harareIso } from "@/lib/time";
import { initials, moment } from "@/lib/visitors";

export type OnDutyShift = {
  id: string;
  started_at: string;
  guard: { full_name: string; avatar_url: string | null; phone: string | null } | null;
};

// Who is at the gate now, and who is down for the shift after this one.
export function OnDuty({
  shifts,
  next,
  today,
}: {
  shifts: OnDutyShift[];
  next: { shift: DutyShiftKey; starts: string; guards: string[] };
  today: string;
}) {
  const NextIcon = next.shift === "night" ? Moon : Sun;

  return (
    <section className="rounded-[26px] bg-card px-5 pt-5 pb-3 @5xl:px-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">On duty</h2>
        <Link href="/manager/schedule" className="-my-2.5 py-2.5 text-[15px] font-semibold text-success hover:underline">
          Schedule
        </Link>
      </div>

      {shifts.length === 0 ? (
        <p className="border-t border-navy/10 py-4 text-[15px] text-navy/65">No guard is signed in right now.</p>
      ) : (
        <ul>
          {shifts.map(({ id, started_at, guard }) => {
            const name = guard?.full_name ?? "Unknown guard";
            const startedToday = harareIso(started_at).slice(0, 10) === today;
            return (
              <li key={id} className="flex items-center gap-3 border-t border-navy/10 py-3">
                <Avatar
                  src={guard?.avatar_url}
                  size={44}
                  className="!bg-well text-sm font-semibold"
                  fallback={<span aria-hidden="true">{initials(name)}</span>}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-base leading-tight font-semibold">{name}</p>
                  <p className="text-sm text-navy/65">
                    Since {startedToday ? formatHarareClockTime(started_at) : moment(started_at, today)}
                  </p>
                </div>
                {guard?.phone ? (
                  <a
                    href={`tel:${guard.phone}`}
                    aria-label={`Call ${name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-solid text-accent transition-transform duration-100 active:scale-95"
                  >
                    <Phone className="h-[18px] w-[18px]" aria-hidden="true" />
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <p className="flex items-start gap-3 border-t border-navy/10 py-3.5 text-[15px] leading-snug text-navy/65">
        <NextIcon className="mt-px h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span>
          {next.starts}:{" "}
          {next.guards.length > 0 ? next.guards.join(" and ") : <span className="font-semibold text-danger">nobody assigned</span>}
        </span>
      </p>
    </section>
  );
}
