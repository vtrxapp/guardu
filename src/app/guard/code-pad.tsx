"use client";

import { Delete, Phone, ScanQrCode } from "lucide-react";

export type Direction = "in" | "out";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

const keyClass =
  "flex items-center justify-center rounded-3xl bg-white/10 text-3xl font-medium text-white transition-[transform,background-color] duration-100 active:scale-95 active:bg-accent active:text-navy disabled:pointer-events-none";

// The half of the gate screen the guard touches: which way the visitor is
// going, the code, and the keys. It stays put while the answer changes
// beside it. `locked` freezes it while an answer is waiting for the guard's
// decision, so a stray tap can't throw away a visitor who was never logged.
export function CodePad({
  direction,
  code,
  locked,
  checking,
  className = "",
  onDirection,
  onDigit,
  onBackspace,
  onScan,
  onCallResident,
}: {
  direction: Direction;
  code: string;
  locked: boolean;
  checking: boolean;
  className?: string;
  onDirection: (direction: Direction) => void;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onScan: () => void;
  onCallResident: () => void;
}) {
  return (
    <section
      aria-label="Enter a code"
      className={`flex flex-col gap-[clamp(0.5rem,1.6vh,0.75rem)] rounded-[32px] bg-navy p-4 text-white split:p-[clamp(0.75rem,2.4vh,1.25rem)] ${className}`}
    >
      <div role="group" aria-label="Which way are they going?" className="relative grid grid-cols-2 rounded-full bg-white/10 p-1">
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white transition-transform duration-[280ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
            direction === "out" ? "translate-x-full" : ""
          }`}
        />
        {(["in", "out"] as const).map((d) => (
          <button
            key={d}
            type="button"
            disabled={locked}
            aria-pressed={direction === d}
            onClick={() => onDirection(d)}
            className={`relative h-12 rounded-full text-[17px] font-semibold transition-colors duration-200 ${
              direction === d ? "text-navy" : "text-white/75"
            }`}
          >
            {d === "in" ? "Arriving" : "Leaving"}
          </button>
        ))}
      </div>

      <div
        role="img"
        aria-label={code ? `Code so far: ${code.split("").join(" ")}` : "No digits entered yet"}
        className="grid h-[clamp(3.125rem,9.5vh,5.25rem)] grid-cols-6 gap-1.5"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={`flex items-center justify-center rounded-2xl font-mono text-4xl font-semibold transition-colors duration-150 ${
              i === 3 ? "ml-1" : i === 2 ? "mr-1" : ""
            } ${code[i] ? "bg-white/25" : i === code.length && !locked ? "bg-white/15" : "bg-white/[0.07]"} ${
              checking ? "animate-pulse" : ""
            }`}
          >
            {code[i] ?? ""}
          </span>
        ))}
      </div>

      <div
        className={`grid flex-1 auto-rows-[minmax(clamp(3rem,7.5vh,3.5rem),1fr)] grid-cols-3 gap-2.5 transition-opacity duration-200 split:max-h-[30rem] ${
          locked ? "opacity-40" : ""
        }`}
      >
        {DIGITS.map((digit) => (
          <button key={digit} type="button" disabled={locked} onClick={() => onDigit(digit)} className={keyClass}>
            {digit}
          </button>
        ))}
        <button
          type="button"
          disabled={locked}
          onClick={onScan}
          className={`${keyClass} flex-col gap-0.5 !text-sm !font-semibold`}
        >
          <ScanQrCode className="h-6 w-6" aria-hidden="true" />
          Scan QR
        </button>
        <button type="button" disabled={locked} onClick={() => onDigit("0")} className={keyClass}>
          0
        </button>
        <button type="button" disabled={locked} onClick={onBackspace} aria-label="Delete last digit" className={keyClass}>
          <Delete className="h-7 w-7" aria-hidden="true" />
        </button>
      </div>

      {/* Logging by hand only ever records someone coming in, so it isn't
          offered while checking people out. */}
      {direction === "in" ? (
        <button
          type="button"
          disabled={locked}
          onClick={onCallResident}
          className="mt-auto flex h-[clamp(3rem,8vh,3.5rem)] shrink-0 items-center justify-center gap-2.5 rounded-full border-2 border-white/30 text-[17px] font-semibold transition-[transform,opacity] duration-100 active:scale-[0.98] disabled:opacity-40"
        >
          <Phone className="h-5 w-5" aria-hidden="true" />
          No code? Call the resident
        </button>
      ) : null}
    </section>
  );
}
