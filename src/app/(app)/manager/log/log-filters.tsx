"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, X } from "lucide-react";
import { DateField } from "@/components/date-field";
import { SearchBox } from "@/components/search-box";
import { ThreeDotLoader } from "@/components/three-dot-loader";
import { addDays } from "@/lib/time";
import { isAboutNow, LOG_CAME_BY, LOG_STATUSES, logHref, logQuery, readLogFilter, type LogFilter } from "@/lib/log-filter";

const RANGES = [
  { label: "Today", back: 0 },
  { label: "7 days", back: 6 },
  { label: "30 days", back: 29 },
];

const TYPING_PAUSE_MS = 350;

type Choice = { value: string; label: string };
type Option = { id: string; label: string };

const NOTHING_PICKED = { q: "", status: "", house: "", guard: "", by: "" } as const;

const normalise = (draft: LogFilter) => readLogFilter((name) => draft[name as keyof LogFilter]);

function Picker({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly Choice[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative min-w-0 sm:max-w-60">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 w-full appearance-none truncate rounded-full bg-well pr-10 pl-4 text-[15px] outline-none max-sm:pr-8 max-sm:pl-3.5 focus:ring-2 focus:ring-navy ${
          value ? "font-semibold ring-1 ring-navy" : ""
        }`}
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 max-sm:right-3 -translate-y-1/2 text-navy/65"
        aria-hidden="true"
      />
    </div>
  );
}

const all = (label: string, options: Option[]): Choice[] => [
  { value: "", label },
  ...options.map((o) => ({ value: o.id, label: o.label })),
];

// Narrows the log as you type or choose, with no button to press. The
// address always says what is being shown, so Back, refresh and a shared
// link all behave.
export function LogFilters({
  filter,
  today,
  houses,
  guards,
}: {
  filter: LogFilter;
  today: string;
  houses: Option[];
  guards: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(filter);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const waiting = useRef<() => void>(undefined);

  // Follow the address when something other than these controls changed it,
  // such as the sidebar's own link to the log. `resets` remounts the date
  // fields, which hold their own value.
  const shown = logQuery(filter);
  const [seen, setSeen] = useState(shown);
  const [sent, setSent] = useState(shown);
  const [resets, setResets] = useState(0);
  const [follows, setFollows] = useState(0);
  if (shown !== seen) {
    setSeen(shown);
    if (shown !== sent) {
      setSent(shown);
      setDraft(filter);
      setResets((n) => n + 1);
      setFollows((n) => n + 1);
    }
  }

  // Something typed just before that must not undo it a moment later.
  function forget() {
    clearTimeout(timer.current);
    waiting.current = undefined;
  }
  useEffect(() => forget, [follows]);

  function change(patch: Partial<LogFilter>, wait = 0) {
    const next = { ...draft, ...patch };
    setDraft(next);
    forget();
    waiting.current = () => {
      forget();
      const wanted = normalise(next);
      setSent(logQuery(wanted));
      startTransition(() => router.replace(logHref(wanted), { scroll: false }));
    };
    timer.current = setTimeout(waiting.current, wait);
  }

  const dateClass = "h-11 !rounded-full !border-transparent !bg-well px-4 text-[15px] whitespace-nowrap max-[399px]:px-3 max-[399px]:[&>svg]:hidden";

  return (
    // Leaving a field applies it at once, so that a link pressed straight
    // after typing comes second and wins.
    <div role="search" onBlur={() => waiting.current?.()} className="flex flex-col gap-3 px-4 pb-4">
      <div className="flex flex-wrap gap-3">
        <SearchBox
          className="flex-[1_1_16rem]"
          label="Search the visitor log"
          placeholder="Name, house, plate, code or guard"
          value={draft.q}
          onChange={(e) => change({ q: e.target.value }, TYPING_PAUSE_MS)}
        />
        <a
          href={logHref(normalise(draft), "/manager/log/export")}
          className="flex h-11 flex-[1_0_auto] items-center justify-center gap-2 rounded-full bg-solid px-4.5 text-[15px] font-semibold text-white transition-transform duration-100 active:scale-[0.98] sm:flex-none"
        >
          <Download className="h-[17px] w-[17px]" aria-hidden="true" />
          Download
        </a>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Picker
          label="Show"
          choices={LOG_STATUSES}
          value={draft.status}
          onChange={(status) => change({ status: status as LogFilter["status"] })}
        />
        <Picker label="House" choices={all("Every house", houses)} value={draft.house} onChange={(house) => change({ house })} />
        <Picker label="Guard" choices={all("Every guard", guards)} value={draft.guard} onChange={(guard) => change({ guard })} />
        <Picker
          label="How they came"
          choices={LOG_CAME_BY}
          value={draft.by}
          onChange={(by) => change({ by: by as LogFilter["by"] })}
        />
        {draft.q || draft.status || draft.house || draft.guard || draft.by ? (
          <button
            type="button"
            onClick={() => change(NOTHING_PICKED)}
            className="flex h-11 items-center justify-self-start gap-1.5 rounded-full px-3 text-[15px] font-semibold text-success hover:bg-navy/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Clear filters
          </button>
        ) : null}
      </div>

      {/* Who is inside now has nothing to do with dates. */}
      <div className={isAboutNow(draft.status) ? "hidden" : "flex flex-wrap items-center gap-x-2 gap-y-3"}>
        {RANGES.map(({ label, back }) => {
          const from = addDays(today, -back);
          const on = draft.to === today && draft.from === from;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              onClick={() => {
                change({ from, to: today });
                setResets((n) => n + 1);
              }}
              className={`h-11 rounded-full px-4 text-[15px] font-semibold transition-[transform,background-color,color] duration-150 active:scale-95 ${
                on ? "bg-chosen text-chosen-ink" : "bg-well"
              }`}
            >
              {label}
            </button>
          );
        })}
        <div key={resets} className="order-1 flex w-full items-center gap-2 text-[15px] sm:w-auto">
          <div className="flex-1 sm:w-40 sm:flex-none">
            <DateField
              name="from"
              label="From"
              defaultValue={draft.from}
              onValueChange={(from) => change({ from }, TYPING_PAUSE_MS)}
              className={dateClass}
            />
          </div>
          <span className="text-navy/65">to</span>
          <div className="flex-1 sm:w-40 sm:flex-none">
            <DateField
              name="to"
              label="To"
              defaultValue={draft.to}
              onValueChange={(to) => change({ to }, TYPING_PAUSE_MS)}
              className={dateClass}
            />
          </div>
        </div>
        {/* On a phone this goes beside the buttons, so it never leaves an empty line. */}
        <span className="flex h-11 items-center px-1 text-navy/65 sm:order-2">{pending ? <ThreeDotLoader /> : null}</span>
      </div>
    </div>
  );
}
