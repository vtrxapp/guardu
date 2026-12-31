import { Check, X } from "lucide-react";
import type { GateLogEntry } from "@/lib/gate-log";

export function GateLogIcon({ allowed }: { allowed: boolean }) {
  const Icon = allowed ? Check : X;
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
        allowed ? "bg-accent text-ink" : "bg-danger/10 text-danger"
      }`}
    >
      <Icon className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
    </span>
  );
}

// `entries` is null when the log couldn't be read - which must not look the
// same as a guard who hasn't checked anyone yet.
export function LastChecks({ entries }: { entries: GateLogEntry[] | null }) {
  return (
    <>
      <h2 className="text-[17px] font-semibold">Your last checks</h2>
      {entries === null ? (
        <p className="py-4 text-base text-navy/65">Couldn&apos;t load these just now. Checking codes still works.</p>
      ) : entries.length === 0 ? (
        <p className="py-4 text-base text-navy/65">Nobody yet today. Each visitor you check will show here.</p>
      ) : (
        <ul className="divide-y divide-navy/10 [@media(max-height:680px)_and_(orientation:landscape)]:[&>li:nth-child(n+3)]:hidden">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-4 py-3">
              <GateLogIcon allowed={entry.allowed} />
              <div className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:justify-between md:gap-4">
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-snug break-words">{entry.name}</p>
                  <p className="truncate text-[15px] text-navy/65">
                    {entry.house}
                    {entry.manual ? " · By phone" : ""}
                  </p>
                </div>
                <p className="shrink-0 text-[15px] text-navy/65">{entry.outcome}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
