"use client";

import { useState } from "react";
import Link from "next/link";
import { axisStep, type ChartPoint } from "@/lib/overview";
import { logHref } from "@/lib/log-filter";

const WIDTH = 700;
const HEIGHT = 210;

const arrivalsText = (n: number) => `${n} ${n === 1 ? "arrival" : "arrivals"}`;

// Arrivals over time as one line. Pointing at, tabbing to or tapping a
// moment names it and offers that stretch of the log; it starts on the
// latest one. Every number is also in a table for screen readers.
//
// Give it a `key` per stretch of days: that is what redraws the line and
// puts the marker back at the end, including when midnight starts a new day
// that has fewer points so far.
export function ArrivalsChart({ title, points }: { title: string; points: ChartPoint[] }) {
  const lastKnown = points.findLastIndex((p) => p.arrivals !== null);
  const [active, setActive] = useState(lastKnown);

  const step = axisStep(Math.max(...points.map((p) => p.arrivals ?? 0)));
  const max = step * 3;
  const gap = 100 / (points.length - 1);
  const top = (arrivals: number) => (1 - arrivals / max) * 100;
  const known = points.slice(0, lastKnown + 1).map((p) => p.arrivals ?? 0);
  const line = known
    .map((n, i) => `${i ? "L" : "M"}${((i * gap) / 100) * WIDTH} ${(top(n) / 100) * HEIGHT}`)
    .join(" ");
  const point = points[active];
  // Twelve hours don't fit side by side, so every other one is named.
  const named = (i: number) => points.length <= 7 || i % 2 === 0;

  return (
    <section className="relative rounded-[26px] bg-white px-5 pt-5 pb-4 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-navy @3xl:col-span-2 @5xl:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link
          href={logHref({ from: point.from, to: point.to, status: "in" })}
          className="-my-2.5 py-2.5 text-[15px] font-semibold text-success hover:underline"
        >
          See {point.from === point.to ? "that day" : "that week"} in the log
        </Link>
      </div>

      {/* The space above fits the label over a day that reaches the top line. */}
      <div aria-hidden="true" className="relative mt-13 mr-1 mb-9 ml-9" style={{ height: HEIGHT }}>
        {[3, 2, 1, 0].map((n) => (
          <div key={n} className="absolute inset-x-0 h-px bg-navy/10" style={{ top: `${top(n * step)}%` }}>
            <span className="absolute top-[-9px] -left-9 text-[13px] leading-[18px] text-navy/65 tabular-nums">{n * step}</span>
          </div>
        ))}

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full animate-[draw-in_0.6s_cubic-bezier(.2,.8,.2,1)_both] overflow-visible motion-reduce:animate-none"
        >
          <path d={`${line} L${((lastKnown * gap) / 100) * WIDTH} ${HEIGHT} L0 ${HEIGHT} Z`} className="fill-accent/40" />
          <path
            d={line}
            fill="none"
            className="stroke-navy"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div className="pointer-events-none absolute inset-y-0 w-px bg-navy/40" style={{ left: `${active * gap}%` }} />
        <div
          className="pointer-events-none absolute h-3 w-3 -translate-1/2 rounded-full bg-navy ring-2 ring-white"
          style={{ left: `${active * gap}%`, top: `${top(point.arrivals ?? 0)}%` }}
        />
        <div
          className="pointer-events-none absolute z-10 rounded-[12px] bg-navy px-3 py-2 text-sm whitespace-nowrap text-white transition-[left,top] duration-[180ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
          style={{
            left: `${active * gap}%`,
            top: `${top(point.arrivals ?? 0)}%`,
            // Leans inwards near either end, so it never leaves the card.
            transform: `translate(${-10 - active * gap * 0.8}%, calc(-100% - 14px))`,
          }}
        >
          <strong className="font-semibold">{arrivalsText(point.arrivals ?? 0)}</strong>
          <span className="text-white/75">, {point.title}</span>
        </div>

        {points.map((p, i) => (
          <span
            key={p.title}
            className={`absolute top-full mt-3 -translate-x-1/2 text-[13px] whitespace-nowrap ${
              i === active ? "font-semibold" : "text-navy/65"
            }`}
            style={{ left: `${i * gap}%` }}
          >
            {named(i) ? p.label : ""}
          </span>
        ))}

        {points.slice(0, lastKnown + 1).map((p, i) => {
          const start = Math.max(0, (i - 0.5) * gap);
          const end = Math.min(100, (i + 0.5) * gap);
          return (
            <button
              key={p.title}
              type="button"
              tabIndex={-1}
              onPointerEnter={() => setActive(i)}
              onClick={() => setActive(i)}
              className="absolute -top-6 -bottom-9"
              style={{ left: `${start}%`, width: `${end - start}%` }}
            />
          );
        })}
      </div>

      <label className="sr-only">
        Choose a moment on the chart
        <input
          type="range"
          min={0}
          max={lastKnown}
          value={active}
          onChange={(e) => setActive(Number(e.target.value))}
          aria-valuetext={`${point.title}: ${arrivalsText(point.arrivals ?? 0)}`}
        />
      </label>
      {/* The class goes on a wrapper: a table grows to fit its columns
          whatever width it is given, which would widen the whole page. */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <tbody>
            {points.map((p) =>
              p.arrivals === null ? null : (
                <tr key={p.title}>
                  <th scope="row">{p.title}</th>
                  <td>{arrivalsText(p.arrivals)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
