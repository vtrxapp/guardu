"use client";

import { useState } from "react";
import { Phone } from "lucide-react";
import { SearchBox } from "@/components/search-box";
import { keepTimesTogether } from "@/lib/visitors";
import { EmptyNote } from "../../page-header";

export type ExpectedVisit = {
  id: string;
  name: string;
  phone: string;
  plate: string | null;
  house: string;
  resident: string;
  /** e.g. "Today" or "Tue 5 Jan". */
  day: string;
  times: string;
  repeats: string | null;
};

const STEP = 50;
const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");

export function ExpectedList({ visits }: { visits: ExpectedVisit[] }) {
  const [search, setSearch] = useState("");
  const [showing, setShowing] = useState(STEP);
  const needle = squash(search);
  const matching = visits.filter((v) =>
    [v.name, v.house, v.resident, v.plate ?? ""].some((text) => squash(text).includes(needle)),
  );
  const days = new Map<string, ExpectedVisit[]>();
  for (const visit of matching.slice(0, showing)) days.set(visit.day, [...(days.get(visit.day) ?? []), visit]);

  return (
    <section className="rounded-[26px] bg-card px-2 pt-5 pb-3">
      <div className="px-4 pb-4">
        <SearchBox
          label="Search expected visitors"
          placeholder="Visitor, house, resident or plate"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {matching.length === 0 ? (
        visits.length === 0 ? (
          <EmptyNote title="Nobody is expected">Visitors residents invite will show here until they arrive.</EmptyNote>
        ) : (
          <EmptyNote title="Nobody matches that">Try part of a name, a house or a number plate.</EmptyNote>
        )
      ) : (
        [...days].map(([day, dayVisits]) => (
          <div key={day}>
            <h2 className="px-4 pt-3 pb-2 text-lg font-semibold">{day}</h2>
            <ul>
              {dayVisits.map((visit) => (
                <li
                  key={visit.id}
                  className="grid gap-x-6 gap-y-1 border-t border-navy/10 px-4 py-3.5 text-[15px] @3xl:grid-cols-[1.2fr_1.2fr_1fr] @3xl:items-start"
                >
                  <div className="min-w-0">
                    <p className="text-base font-semibold break-words">{visit.name}</p>
                    <a
                      href={`tel:${visit.phone}`}
                      className="-my-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-navy/65 hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      {visit.phone}
                    </a>
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium">{keepTimesTogether(visit.times)}</p>
                    {visit.repeats ? <p className="text-navy/65">{visit.repeats}</p> : null}
                  </div>
                  <div className="min-w-0">
                    <p>{visit.house}</p>
                    <p className="text-navy/65">{[`Invited by ${visit.resident}`, visit.plate].filter(Boolean).join(", ")}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {matching.length > showing ? (
        <button
          type="button"
          onClick={() => setShowing(showing + STEP)}
          className="mx-2 flex h-12 w-[calc(100%-1rem)] items-center justify-center rounded-full text-[15px] font-semibold text-success hover:bg-navy/5"
        >
          Show {Math.min(STEP, matching.length - showing)} more of {matching.length - showing}
        </button>
      ) : null}
    </section>
  );
}
