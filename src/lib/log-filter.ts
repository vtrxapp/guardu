import { addDays, harareToday, isCalendarDate } from "@/lib/time";

// What the visitor log can be narrowed to, and how that is written in the
// address bar, so any view of it can be linked to, bookmarked or exported.
export const LOG_STATUSES = [
  { value: "", label: "Everyone" },
  { value: "in", label: "Let in" },
  { value: "inside", label: "Inside now" },
  { value: "left", label: "Left" },
  { value: "away", label: "Turned away" },
  { value: "early", label: "Came early" },
  { value: "late", label: "Came late" },
  { value: "nocode", label: "Left without a code" },
  { value: "reported", label: "Resident said they left" },
  { value: "open", label: "No exit logged" },
] as const;

// How the guard knew to expect them.
export const LOG_CAME_BY = [
  { value: "", label: "Code or phone" },
  { value: "code", label: "Came with a code" },
  { value: "phone", label: "Agreed by phone" },
] as const;

export type LogStatus = (typeof LOG_STATUSES)[number]["value"];
export type LogFilter = {
  from: string;
  to: string;
  q: string;
  status: LogStatus;
  /** The id of one house, or "" for all of them. */
  house: string;
  /** The id of one guard, or "" for all of them. */
  guard: string;
  by: (typeof LOG_CAME_BY)[number]["value"];
};

// This one is about this moment, so the dates don't apply to it.
export const isAboutNow = (status: LogStatus) => status === "inside";

const DEFAULT_DAYS = 30;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function readLogFilter(get: (name: string) => string | null | undefined): LogFilter {
  const today = harareToday();
  const to = isCalendarDate(get("to")) ? get("to")! : today;
  const from = isCalendarDate(get("from")) ? get("from")! : addDays(to, -(DEFAULT_DAYS - 1));
  const status = LOG_STATUSES.find((s) => s.value === get("status"))?.value ?? "";
  // In lower case, as the database writes them, so the pickers can match them.
  const id = (name: string) => (UUID.test(get(name) ?? "") ? get(name)!.toLowerCase() : "");
  return {
    // Dates picked back to front still mean the days between them.
    from: from < to ? from : to,
    to: from < to ? to : from,
    q: get("q")?.trim() ?? "",
    status,
    house: id("house"),
    guard: id("guard"),
    by: LOG_CAME_BY.find((b) => b.value === get("by"))?.value ?? "",
  };
}

export function logQuery(filter: Partial<LogFilter>): string {
  const params = new URLSearchParams();
  for (const key of ["from", "to", "status", "house", "guard", "by", "q"] as const) {
    if (filter[key]) params.set(key, filter[key]);
  }
  return params.toString();
}

export function logHref(filter: Partial<LogFilter>, path = "/manager/log"): string {
  const query = logQuery(filter);
  return query ? `${path}?${query}` : path;
}
