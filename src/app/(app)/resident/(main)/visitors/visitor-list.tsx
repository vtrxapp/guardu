"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import type { VisitorRow } from "../../load-visitors";
import { VisitorRowLink } from "../../visitor-row";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "upcoming", label: "Upcoming" },
  { value: "inside", label: "Inside" },
  { value: "used", label: "Used" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

const SECTIONS = [
  { group: "inside", title: "Inside now" },
  { group: "expected", title: "Expected" },
  { group: "past", title: "Past" },
] as const;

const PREVIEW_COUNT = 10;

function Rows({ rows }: { rows: VisitorRow[] }) {
  const [showAll, setShowAll] = useState(false);
  const hidden = rows.length - PREVIEW_COUNT;
  return (
    <>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {(showAll ? rows : rows.slice(0, PREVIEW_COUNT)).map((row) => (
          <VisitorRowLink key={row.id} row={row} showPlate />
        ))}
      </ul>
      {hidden > 0 && !showAll ? (
        <button type="button" onClick={() => setShowAll(true)} className="h-12 self-start text-base font-semibold text-success">
          Show {hidden} more
        </button>
      ) : null}
    </>
  );
}

export function VisitorList({ rows }: { rows: VisitorRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  // Codes are shown as "482 913", so people will type the space too.
  const compact = needle.replace(/\s+/g, "");
  const matches = rows.filter((row) => {
    if (filter === "inside" ? row.group !== "inside" : filter !== "all" && row.display !== filter) return false;
    if (!needle) return true;
    return (
      row.name.toLowerCase().includes(needle) ||
      (row.plate ?? "").toLowerCase().replace(/\s+/g, "").includes(compact) ||
      row.code.toLowerCase().includes(compact) ||
      (row.exitCode ?? "").includes(compact)
    );
  });

  return (
    <>
      <header className="sticky top-0 z-20 bg-bg/95 pt-5 pb-3 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-4xl px-5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">Visitors</h1>
          <label className="mt-3 flex h-14 items-center gap-3 rounded-[20px] bg-card px-4 focus-within:ring-2 focus-within:ring-navy">
            <Search className="h-5 w-5 shrink-0 text-navy/65" aria-hidden="true" />
            <span className="sr-only">Search your visitors</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, number plate or code"
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-navy/65"
            />
          </label>
          <div role="group" aria-label="Filter by status" className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={`h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold transition-[transform,background-color,color] duration-150 active:scale-95 ${
                  filter === f.value ? "bg-chosen text-chosen-ink" : "bg-card"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-5 pt-2 pb-32">
        {rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-base text-balance text-navy/65">
            No visitors yet. Invite someone to get a code you can send on WhatsApp.
          </p>
        ) : matches.length === 0 ? (
          <p className="px-4 py-12 text-center text-base text-balance text-navy/65">
            {needle ? "No visitors match that search." : "No visitors with this status."}
          </p>
        ) : filter === "all" && !needle ? (
          SECTIONS.map(({ group, title }) => {
            const section = matches.filter((row) => row.group === group);
            return section.length > 0 ? (
              <section key={group} className="flex flex-col gap-2.5">
                <h2 className="text-[17px] font-semibold">{title}</h2>
                <Rows rows={section} />
              </section>
            ) : null;
          })
        ) : (
          // Keyed so "show more" starts closed again for each new filter.
          <Rows key={filter} rows={matches} />
        )}
      </div>
    </>
  );
}
