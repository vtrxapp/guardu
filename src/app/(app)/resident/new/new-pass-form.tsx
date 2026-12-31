"use client";

import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, Car, ChevronDown, ChevronLeft, MessageCircle, User } from "lucide-react";
import { Button } from "@/components/button";
import { DateField } from "@/components/date-field";
import { Segmented } from "@/components/segmented";
import { addDays } from "@/lib/time";
import { describeInvite, firstName, initials, keepTimesTogether, laterNow, type Now } from "@/lib/visitors";
import { DateTile, TimeTile } from "../schedule-fields";
import { createPass, deleteSavedVisitor } from "./actions";

type SavedVisitor = {
  id: string;
  full_name: string;
  phone: string | null;
  vehicle_plate: string | null;
};

type EntryPass = {
  id: string;
  visitor_name: string;
  visitor_phone: string;
  vehicle_plate: string | null;
  pass_type: "one_visit" | "recurring";
};

type Visitor = { name: string; phone: string; plate: string };
type When = "today" | "tomorrow" | "pick" | "repeat";
type Quick = "day" | "afternoon" | "overnight";
type Times = { start: string; end: string; leaveDate: string };

const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

// The usual visits, one tap each. For today they start from the hour it is
// now, because nobody is coming at 8 AM once it's 2 PM. Null when there's
// nothing left of it today.
function quickTimes(quick: Quick, date: string, now: Now): Times | null {
  const hour = date === now.today ? Number(now.time.slice(0, 2)) : 0;
  if (quick === "overnight") {
    return { start: clock(Math.max(18, hour)), end: "10:00", leaveDate: date ? addDays(date, 1) : "" };
  }
  if (quick === "afternoon") {
    return hour >= 16 ? null : { start: clock(Math.max(14, hour)), end: "17:00", leaveDate: date };
  }
  if (hour >= 17) return { start: clock(hour), end: hour < 21 ? "22:00" : "23:59", leaveDate: date };
  return { start: clock(Math.max(8, hour)), end: "18:00", leaveDate: date };
}

const DAYS = [
  { value: 1, short: "M", label: "Monday" },
  { value: 2, short: "T", label: "Tuesday" },
  { value: 3, short: "W", label: "Wednesday" },
  { value: 4, short: "T", label: "Thursday" },
  { value: 5, short: "F", label: "Friday" },
  { value: 6, short: "S", label: "Saturday" },
  { value: 7, short: "S", label: "Sunday" },
];

const chipClass = (on: boolean) =>
  `flex h-12 items-center justify-center rounded-full px-4 text-base font-semibold transition-[transform,background-color,color] duration-150 active:scale-95 ${
    on ? "bg-chosen text-chosen-ink" : "bg-card"
  }`;

// Shares the row out, so four choices fit across a phone without wrapping.
const choiceClass = (on: boolean) => `${chipClass(on)} flex-auto !px-2 whitespace-nowrap max-[389px]:!text-[15px]`;

const legendClass = "mb-2.5 text-[17px] font-semibold";

function Field({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <label className="flex min-h-16 items-center gap-3.5 rounded-[20px] bg-card px-4 focus-within:ring-2 focus-within:ring-navy">
      <span className="shrink-0 text-navy/65">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col py-2">
        <span className="text-[13px] leading-tight text-navy/65">{label}</span>
        {children}
      </span>
    </label>
  );
}

const fieldInput = "w-full bg-transparent text-[17px] font-medium outline-none placeholder:font-normal placeholder:text-navy/45";

export function NewPassForm({
  savedVisitors,
  entryPasses,
  initialSavedId,
  initialVisitor,
  now: openedAt,
}: {
  savedVisitors: SavedVisitor[];
  entryPasses: EntryPass[];
  initialSavedId: string | null;
  initialVisitor: Visitor | null;
  now: Now;
}) {
  const [state, formAction, pending] = useActionState(createPass, { error: null });

  // An error describes what was sent, so it goes as soon as that's edited.
  const [edited, setEdited] = useState(false);

  // This form can be left open past midnight.
  const [now, setNow] = useState(openedAt);
  const [opened] = useState(() => Date.now());
  const [newDay, setNewDay] = useState(false);

  const [saved, setSaved] = useState(savedVisitors);
  const initialSaved = savedVisitors.find((v) => v.id === initialSavedId);
  const [savedId, setSavedId] = useState(initialSaved?.id ?? "");
  const [visitor, setVisitor] = useState<Visitor>(
    initialSaved ? fromSaved(initialSaved) : (initialVisitor ?? { name: "", phone: "", plate: "" }),
  );
  const [kind, setKind] = useState<"entry" | "exit">("entry");
  const [linkedPassId, setLinkedPassId] = useState("");

  // Late in the evening "today" has nothing left to offer, so start on tomorrow.
  const [when, setWhen] = useState<When>(now.time < "21:00" ? "today" : "tomorrow");
  const [pickedDate, setPickedDate] = useState("");
  const [from, setFrom] = useState(now.today);
  const [until, setUntil] = useState(() => addDays(now.today, 30));
  const [days, setDays] = useState<number[]>([]);

  const date = when === "today" ? now.today : when === "tomorrow" ? addDays(now.today, 1) : pickedDate;

  const [quick, setQuick] = useState<Quick | null>("day");
  const [custom, setCustom] = useState<Times>({ start: "08:00", end: "18:00", leaveDate: "" });
  // Only someone coming in, once, can stay on to another day.
  const oneStay = when !== "repeat" && kind === "entry";
  const chosen = (quick && quickTimes(quick, when === "repeat" ? "" : date, now)) || custom;
  const { start, end } = chosen;
  const leaveDate = oneStay ? chosen.leaveDate || date : date;

  // When a new day starts, "Tomorrow" becomes "Today" and keeps the date that
  // was chosen, while a "Today" that is over has to be chosen again. Returns
  // whether anything changed.
  function catchUp(): boolean {
    const later = laterNow(openedAt, Date.now() - opened);
    if (later.today === now.today) return false;
    setNow(later);
    if (when === "today" || when === "tomorrow") {
      setWhen(date === later.today ? "today" : "pick");
      setPickedDate("");
    }
    return true;
  }
  useEffect(() => {
    const timer = setInterval(catchUp, 15_000);
    return () => clearInterval(timer);
  });

  const summary = describeInvite(
    { name: visitor.name, kind, repeat: when === "repeat", date, leaveDate, from, until, days, start, end },
    now,
  );

  const error = newDay ? "It's past midnight now. Check the day, then try again." : state.error;

  const selected = saved.find((v) => v.id === savedId);
  const unchanged = selected !== undefined && same(fromSaved(selected), visitor);

  function chooseSaved(person: SavedVisitor) {
    setEdited(true);
    if (person.id === savedId) {
      setSavedId("");
      setVisitor({ name: "", phone: "", plate: "" });
      return;
    }
    setSavedId(person.id);
    setVisitor(fromSaved(person));
  }

  async function forget(id: string) {
    setSaved((prev) => prev.filter((v) => v.id !== id));
    setSavedId("");
    await deleteSavedVisitor(id);
  }

  function chooseLinked(id: string) {
    setLinkedPassId(id);
    const pass = entryPasses.find((p) => p.id === id);
    if (pass) {
      setSavedId("");
      setVisitor({ name: pass.visitor_name, phone: pass.visitor_phone, plate: pass.vehicle_plate ?? "" });
    }
  }

  // Moving to another day keeps the times, and how many nights they stay.
  function moveTo(next: When, nextPicked: string) {
    setEdited(true);
    const nextDate = next === "today" ? now.today : next === "tomorrow" ? addDays(now.today, 1) : nextPicked;
    if (quick) {
      if ((quick === "overnight" && next === "repeat") || !quickTimes(quick, nextDate, now)) setQuick("day");
    } else if (date && nextDate && next !== "repeat" && custom.leaveDate) {
      const nights = (Date.parse(custom.leaveDate) - Date.parse(date)) / 86_400_000;
      setCustom({ ...custom, leaveDate: addDays(nextDate, Math.max(0, nights)) });
    }
    setWhen(next);
    setPickedDate(nextPicked);
  }

  function chooseKind(next: "entry" | "exit") {
    if (next === "exit" && quick === "overnight") setQuick("day");
    setKind(next);
  }

  // Starts from whatever is showing, so it's a nudge, not a restart.
  function setTimes(change: Partial<Times>) {
    setEdited(true);
    setCustom({ start, end, leaveDate, ...change });
    setQuick(null);
  }

  const quickPicks = (
    [
      ["day", when === "today" && now.time >= "17:00" ? "This evening" : "All day"],
      ["afternoon", "Afternoon"],
      ["overnight", "Overnight"],
    ] as const
  ).filter(([value]) => (value === "overnight" ? oneStay : when === "repeat" || quickTimes(value, date, now)));

  return (
    <main className="flex flex-1 flex-col bg-bg text-navy">
      <form
        action={formAction}
        onSubmit={(e) => {
          // Submitted by hand because React clears a form once its action
          // finishes, which would wipe the chosen values after an error.
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setEdited(false);
          // What was on the screen when they pressed the button is out of date.
          const outOfDate = catchUp();
          setNewDay(outOfDate);
          if (outOfDate) return;
          startTransition(() => formAction(data));
        }}
        onChange={() => setEdited(true)}
        className="flex flex-1 flex-col"
      >
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-5 pt-5 pb-8">
          <header className="flex items-center gap-3">
            <Link
              href="/resident"
              aria-label="Back"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card transition-transform duration-100 active:scale-95"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </Link>
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">
              {kind === "exit" ? "Who's leaving?" : "Who's coming?"}
            </h1>
          </header>

          <Segmented
            label="Which way are they going?"
            options={[
              { value: "entry", label: "Coming in" },
              { value: "exit", label: "Going out" },
            ]}
            value={kind}
            onChange={chooseKind}
          />
          <input type="hidden" name="pass_kind" value={kind} />

          {kind === "exit" ? (
            <div className="flex flex-col gap-2">
              <div className="relative rounded-[20px] bg-card focus-within:ring-2 focus-within:ring-navy">
                <label className="flex min-h-16 flex-col justify-center py-2 pr-12 pl-4">
                  <span className="text-[13px] leading-tight text-navy/65">Their entry code (optional)</span>
                  <select
                    name="linked_pass_id"
                    value={linkedPassId}
                    onChange={(e) => chooseLinked(e.target.value)}
                    className="w-full cursor-pointer appearance-none bg-transparent text-[17px] font-medium text-ellipsis outline-none"
                  >
                    <option value="">They came in another way</option>
                    {entryPasses.map((pass) => (
                      <option key={pass.id} value={pass.id}>
                        {pass.visitor_name}, {pass.pass_type === "recurring" ? "repeat visits" : "one visit"}
                      </option>
                    ))}
                  </select>
                </label>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-navy/65"
                  aria-hidden="true"
                />
              </div>
              <p className="px-1 text-[15px] leading-snug text-navy/65">
                Choosing one closes that visit when they leave. Skip it for someone who had no code, like a guest who
                came in your car.
              </p>
            </div>
          ) : null}

          <fieldset className="min-w-0">
            <legend className="sr-only">Visitor</legend>
            {saved.length > 0 ? (
              <ul aria-label="Saved visitors" className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5">
                {saved.map((person) => (
                  <li key={person.id} className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={savedId === person.id}
                      onClick={() => chooseSaved(person)}
                      className={`${chipClass(savedId === person.id)} gap-2 !pl-1.5`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] ${
                          savedId === person.id ? "bg-accent text-ink" : "bg-well"
                        }`}
                      >
                        {initials(person.full_name)}
                      </span>
                      {person.full_name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-col gap-2">
              <Field icon={<User className="h-5 w-5" aria-hidden="true" />} label="Name">
                <input
                  name="visitor_name"
                  required
                  autoComplete="off"
                  autoCapitalize="words"
                  value={visitor.name}
                  onChange={(e) => setVisitor({ ...visitor, name: e.target.value })}
                  className={fieldInput}
                  placeholder="John Banda"
                />
              </Field>
              <Field icon={<MessageCircle className="h-5 w-5" aria-hidden="true" />} label="WhatsApp number">
                <input
                  name="visitor_phone"
                  required
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  value={visitor.phone}
                  onChange={(e) => setVisitor({ ...visitor, phone: e.target.value })}
                  className={fieldInput}
                  placeholder="077 123 4567"
                />
              </Field>
              <Field icon={<Car className="h-5 w-5" aria-hidden="true" />} label="Number plate (optional)">
                <input
                  name="vehicle_plate"
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={visitor.plate}
                  onChange={(e) => setVisitor({ ...visitor, plate: e.target.value })}
                  className={fieldInput}
                  placeholder="ABC 1234"
                />
              </Field>
            </div>

            {unchanged ? (
              <button
                type="button"
                onClick={() => forget(selected.id)}
                className="mt-1 h-12 px-1 text-base font-semibold text-danger"
              >
                Forget {firstName(selected.full_name)}
              </button>
            ) : (
              <label className="mt-1 flex h-12 cursor-pointer items-center gap-3 px-1 text-base">
                <input type="checkbox" name="remember_visitor" className="h-6 w-6 shrink-0 accent-navy" />
                Remember them for next time
              </label>
            )}
          </fieldset>

          <fieldset className="min-w-0">
            <legend className={legendClass}>{kind === "exit" ? "When are they leaving?" : "When are they coming?"}</legend>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["today", "Today"],
                  ["tomorrow", "Tomorrow"],
                  ["pick", "Pick day"],
                  ["repeat", "Repeat"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={when === value}
                  onClick={() => moveTo(value, pickedDate)}
                  className={choiceClass(when === value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <input type="hidden" name="pass_type" value={when === "repeat" ? "recurring" : "one_visit"} />
            {when !== "repeat" ? <input type="hidden" name="visit_date" value={date} /> : null}

            {when === "pick" ? (
              <div className="mt-3">
                <DateTile
                  label="Visit day"
                  value={pickedDate}
                  onChange={(picked) => moveTo("pick", picked)}
                  today={now.today}
                  min={now.today}
                />
              </div>
            ) : null}

            {when === "repeat" ? (
              <div className="mt-3 flex flex-col gap-3">
                <div role="group" aria-label="Days of the week" className="grid grid-cols-7 gap-1.5">
                  {DAYS.map((day) => (
                    <button
                      key={day.value}
                      type="button"
                      aria-label={day.label}
                      aria-pressed={days.includes(day.value)}
                      onClick={() =>
                        setDays((prev) =>
                          prev.includes(day.value) ? prev.filter((d) => d !== day.value) : [...prev, day.value],
                        )
                      }
                      className={`${chipClass(days.includes(day.value))} !px-0`}
                    >
                      {day.short}
                    </button>
                  ))}
                </div>
                {days.map((day) => (
                  <input key={day} type="hidden" name="recurring_days" value={day} />
                ))}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="mb-1 block px-1 text-[15px] text-navy/65">First day</span>
                    <DateField
                      name="valid_from"
                      required
                      min={now.today}
                      defaultValue={from}
                      onValueChange={setFrom}
                      label="First day"
                      className="h-14 !border-0 px-4 text-base"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block px-1 text-[15px] text-navy/65">Last day</span>
                    <DateField
                      name="valid_until"
                      required
                      min={from || now.today}
                      defaultValue={until}
                      onValueChange={setUntil}
                      label="Last day"
                      className="h-14 !border-0 px-4 text-base"
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="sr-only">Times</legend>
            <div className="grid grid-cols-2 gap-2">
              <TimeTile
                label={kind === "exit" ? "From" : "Arriving"}
                value={start}
                onChange={(time) => setTimes({ start: time })}
              />
              <TimeTile
                label={kind === "exit" ? "Until" : "Leaving by"}
                value={end}
                onChange={(time) => setTimes({ end: time })}
              />
              {oneStay ? (
                <div className="col-span-2">
                  <DateTile
                    label="Leaving on"
                    value={leaveDate}
                    onChange={(day) => setTimes({ leaveDate: day })}
                    today={now.today}
                    min={date || now.today}
                    sameAs={date}
                  />
                </div>
              ) : null}
            </div>
            <div role="group" aria-label="Usual visits" className="mt-3 flex flex-wrap gap-1.5">
              {quickPicks.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={quick === value}
                  onClick={() => {
                    setEdited(true);
                    setQuick(value);
                  }}
                  className={choiceClass(quick === value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <input type="hidden" name="arrival_time_start" value={start} />
            <input type="hidden" name="arrival_time_end" value={end} />
            <input type="hidden" name="leave_date" value={leaveDate} />
          </fieldset>
        </div>

        <div className="sticky bottom-0 z-20 rounded-t-[32px] bg-panel text-white">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-3.5 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {error && !pending && !edited ? (
              <p
                role="alert"
                className="flex animate-[banner-in_0.25s_ease-out] items-start gap-2.5 rounded-[20px] bg-danger-solid px-4 py-3 text-base font-medium motion-reduce:animate-none"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}
            <p role="status" className="text-[17px] leading-snug text-pretty">
              {keepTimesTogether(summary.text)}
            </p>
            <Button
              type="submit"
              size="lg"
              className="!rounded-full disabled:!bg-white/20 disabled:!text-white/75"
              disabled={!summary.ok}
              loading={pending}
              loadingText="Creating..."
            >
              {kind === "exit" ? "Create exit code" : "Create pass"}
            </Button>
          </div>
        </div>
      </form>
    </main>
  );
}

function fromSaved(person: SavedVisitor): Visitor {
  return { name: person.full_name, phone: person.phone ?? "", plate: person.vehicle_plate ?? "" };
}

function same(a: Visitor, b: Visitor): boolean {
  return a.name === b.name && a.phone === b.phone && a.plate === b.plate;
}
