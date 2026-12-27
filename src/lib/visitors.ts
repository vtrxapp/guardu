import type { DisplayStatus } from "@/lib/pass-status";
import { addDays, formatHarareClockTime, formatTime12h, harareDateOf, harareIso, isoDowOf, WEEKDAY_NAMES } from "@/lib/time";

// How a resident sees their visitors: who is coming, who is in the estate
// right now, and who has been. A pass's own status can't say that by
// itself - "used" covers both someone still inside and someone long gone -
// so this reads the pass together with its latest logged visit.

export type Visit = {
  id: string;
  timeIn: string;
  exitCode: string | null;
  exitConfirmedAt: string | null;
};

export type VisitorPass = {
  id: string;
  code: string;
  visitor_name: string;
  visitor_phone: string;
  vehicle_plate: string | null;
  pass_type: "one_visit" | "recurring";
  pass_kind: "entry" | "exit";
  linked_pass_id: string | null;
  valid_from: string;
  valid_until: string;
  arrival_time_start: string;
  arrival_time_end: string;
  recurring_days: number[] | null;
  display: DisplayStatus;
  visit: Visit | null;
};

export type VisitorGroup = "expected" | "inside" | "past";
export type Now = { today: string; time: string };

// What the clock in Harare says some time after `now`. Counts on from the
// server's own answer, because a phone can be set to the wrong date.
export function laterNow(now: Now, elapsedMs: number): Now {
  const [today, time] = harareIso(
    new Date(Date.parse(`${now.today}T${now.time}:00+02:00`) + elapsedMs).toISOString(),
  ).split("T");
  return { today, time };
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (words[0][0] + last).toUpperCase();
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

// "482913" -> "482 913", the way people read a code out loud. Display only.
export function formatPassCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

// "Today", "Tomorrow", "Yesterday", otherwise "Sat 2 Jan" (with the year
// when it isn't this one).
export function relativeDay(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(new Date(`${date}T00:00:00Z`));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const label = `${part("weekday")} ${part("day")} ${part("month")}`;
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${part("year")}`;
}

// The same, for the middle of a sentence: "today", but still "Sat 2 Jan".
function midSentence(day: string): string {
  return /^(Today|Tomorrow|Yesterday)$/.test(day) ? day.toLowerCase() : day;
}

export function describeDays(days: number[] | null): string {
  const sorted = [...new Set(days ?? [])].sort((a, b) => a - b);
  if (sorted.length === 7) return "Every day";
  if (sorted.join() === "1,2,3,4,5") return "Weekdays";
  const names = sorted.map((d) => WEEKDAY_NAMES[d].slice(0, 3));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
}

// The next date this pass could open the gate, or null if there isn't one.
// `skipToday` is for someone who has already been and gone today.
export function nextVisitDate(
  pass: Pick<VisitorPass, "pass_type" | "valid_from" | "valid_until" | "arrival_time_end" | "recurring_days">,
  now: Now,
  skipToday = false,
): string | null {
  const todayIsOver = skipToday || now.time > pass.arrival_time_end.slice(0, 5);
  const from = pass.valid_from > now.today ? pass.valid_from : todayIsOver ? addDays(now.today, 1) : now.today;

  if (pass.pass_type === "one_visit") {
    return pass.valid_from >= from ? pass.valid_from : null;
  }
  for (let i = 0; i < 7; i++) {
    const date = addDays(from, i);
    if (date > pass.valid_until) return null;
    if (pass.recurring_days?.includes(isoDowOf(date))) return date;
  }
  return null;
}

// Arrived, and nobody has logged them leaving.
export function hasOpenVisit(pass: Pick<VisitorPass, "pass_kind" | "visit">): boolean {
  return pass.pass_kind === "entry" && pass.visit !== null && pass.visit.exitConfirmedAt === null;
}

export function visitorGroup(pass: VisitorPass, now: Now): VisitorGroup {
  // Exits aren't always logged at the gate, so an arrival only counts as
  // "inside" today and the day after. Without that, one missed exit would
  // leave a weekly gardener shown as inside for good.
  if (hasOpenVisit(pass) && harareDateOf(pass.visit!.timeIn) >= addDays(now.today, -1)) {
    return "inside";
  }
  return pass.display === "active" || pass.display === "upcoming" ? "expected" : "past";
}

function leftToday(pass: VisitorPass, now: Now): boolean {
  return pass.visit?.exitConfirmedAt != null && harareDateOf(pass.visit.exitConfirmedAt) === now.today;
}

export function upcomingVisit(pass: VisitorPass, now: Now): string | null {
  return nextVisitDate(pass, now, leftToday(pass, now));
}

// "2:06 PM" today, otherwise "yesterday, 2:06 PM" or "Sat 2 Jan, 2:06 PM".
export function moment(timestamp: string, today: string): string {
  const day = relativeDay(harareDateOf(timestamp), today);
  const time = formatHarareClockTime(timestamp);
  return day === "Today" ? time : `${midSentence(day)}, ${time}`;
}

export function timeRange(pass: Pick<VisitorPass, "arrival_time_start" | "arrival_time_end">): string {
  return `${formatTime12h(pass.arrival_time_start)} to ${formatTime12h(pass.arrival_time_end)}`;
}

// Keeps "8 AM" on one line when the text around it wraps.
export function keepTimesTogether(text: string): string {
  return text.replace(/ (AM|PM)\b/g, "\u00a0$1");
}

// The one line under a visitor's name.
export function describeVisit(pass: VisitorPass, now: Now): string {
  const group = visitorGroup(pass, now);

  if (group === "expected") {
    if (pass.pass_type === "one_visit") {
      return nextVisitDate(pass, now)
        ? `${relativeDay(pass.valid_from, now.today)}, ${timeRange(pass)}`
        : `Was due by ${formatTime12h(pass.arrival_time_end)} today`;
    }
    const starts = pass.valid_from > now.today ? `, from ${midSentence(relativeDay(pass.valid_from, now.today))}` : "";
    return `${describeDays(pass.recurring_days)}, ${timeRange(pass)}${starts}`;
  }

  if (pass.display === "cancelled" && group === "past") {
    return pass.pass_type === "one_visit" ? `Cancelled, was for ${midSentence(relativeDay(pass.valid_from, now.today))}` : "Cancelled";
  }
  if (pass.visit?.exitConfirmedAt) return `Left ${moment(pass.visit.exitConfirmedAt, now.today)}`;
  if (pass.visit) {
    return `Arrived ${moment(pass.visit.timeIn, now.today)}${group === "past" ? ", no exit logged" : ""}`;
  }
  return `${pass.display === "used" ? "Used" : "Expired"} ${midSentence(relativeDay(pass.valid_until, now.today))}`;
}

// Soonest first for people still to come, most recent first for the rest.
export function sortVisitors(passes: VisitorPass[], group: VisitorGroup, now: Now): VisitorPass[] {
  if (group === "expected") {
    const key = (p: VisitorPass) => `${upcomingVisit(p, now) ?? "9999"} ${p.arrival_time_start}`;
    return [...passes].sort((a, b) => key(a).localeCompare(key(b)));
  }
  const key = (p: VisitorPass) => p.visit?.exitConfirmedAt ?? p.visit?.timeIn ?? `${p.valid_until}T00:00:00`;
  return [...passes].sort((a, b) => key(b).localeCompare(key(a)));
}

export type InviteDraft = {
  name: string;
  kind: "entry" | "exit";
  repeat: boolean;
  date: string;
  from: string;
  until: string;
  days: number[];
  start: string;
  end: string;
};

// Says back what the resident is about to create, or what is still missing.
export function describeInvite(draft: InviteDraft, now: Now): { ok: boolean; text: string } {
  const who = firstName(draft.name) || "Your visitor";
  const can = draft.kind === "exit" ? "can leave" : "can come in";
  const missing = (text: string) => ({ ok: false, text });

  if (!draft.start || !draft.end) return missing("Set both times.");
  if (draft.start >= draft.end) return missing("The end time must be after the start time.");
  const times = timeRange({ arrival_time_start: draft.start, arrival_time_end: draft.end });

  if (!draft.repeat) {
    if (!draft.date) return missing("Choose the day.");
    if (draft.date < now.today) return missing("That day has already passed.");
    if (draft.date === now.today && now.time > draft.end) {
      return missing(`It's already past ${formatTime12h(draft.end)} today. Choose a later time or another day.`);
    }
    return { ok: true, text: `${who} ${can} once, ${midSentence(relativeDay(draft.date, now.today))}, ${times}.` };
  }

  if (draft.days.length === 0) return missing("Choose which days of the week.");
  if (!draft.from || !draft.until) return missing("Choose the first and last day.");
  if (draft.from > draft.until) return missing("The last day must be after the first day.");
  const days = describeDays(draft.days);
  const every = days === "Every day" ? "every day" : days === "Weekdays" ? "on weekdays" : `every ${days}`;
  return {
    ok: true,
    text: `${who} ${can} ${every}, ${times}, until ${midSentence(relativeDay(draft.until, now.today))}.`,
  };
}
