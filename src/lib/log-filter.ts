import { addDays, harareToday } from "@/lib/time";

// What the visitor log can be narrowed to, and how that is written in the
// address bar, so any view of it can be linked to, bookmarked or exported.
export const LOG_STATUSES = [
  { value: "", label: "Everyone" },
  { value: "in", label: "Let in" },
  { value: "inside", label: "Inside now" },
  { value: "overdue", label: "Overdue" },
  { value: "left", label: "Left" },
  { value: "away", label: "Turned away" },
  { value: "early", label: "Came early" },
  { value: "late", label: "Came late" },
  { value: "nocode", label: "Left without a code" },
  { value: "open", label: "No exit logged" },
] as const;

export type LogStatus = (typeof LOG_STATUSES)[number]["value"];
export type LogFilter = { from: string; to: string; q: string; status: LogStatus };

// These are about this moment, so the dates don't apply to them.
export const isAboutNow = (status: LogStatus) => status === "inside" || status === "overdue";

const DEFAULT_DAYS = 30;

function isDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  // "2026-02-30" has the right shape but silently becomes 2 March.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function readLogFilter(get: (name: string) => string | null | undefined): LogFilter {
  const today = harareToday();
  const to = isDate(get("to")) ? get("to")! : today;
  const from = isDate(get("from")) ? get("from")! : addDays(to, -(DEFAULT_DAYS - 1));
  const status = LOG_STATUSES.find((s) => s.value === get("status"))?.value ?? "";
  // Dates picked back to front still mean the days between them.
  return { from: from < to ? from : to, to: from < to ? to : from, q: get("q")?.trim() ?? "", status };
}

export function logQuery(filter: Partial<LogFilter>): string {
  const params = new URLSearchParams();
  for (const key of ["from", "to", "status", "q"] as const) {
    if (filter[key]) params.set(key, filter[key]);
  }
  return params.toString();
}

export function logHref(filter: Partial<LogFilter>, path = "/manager/log"): string {
  const query = logQuery(filter);
  return query ? `${path}?${query}` : path;
}
