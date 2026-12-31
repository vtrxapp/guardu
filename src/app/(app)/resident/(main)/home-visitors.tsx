"use client";

import { useState } from "react";
import Link from "next/link";
import { Segmented } from "@/components/segmented";
import type { VisitorGroup } from "@/lib/visitors";
import type { VisitorRow } from "../load-visitors";
import { VisitorRowLink } from "../visitor-row";

const PREVIEW_COUNT = 5;

const EMPTY: Record<VisitorGroup, string> = {
  expected: "Nobody is expected. Invite someone and they'll show here.",
  inside: "Nobody is inside right now.",
  past: "Visitors who have been and gone will show here.",
};

export function HomeVisitors({ rows }: { rows: VisitorRow[] }) {
  const inGroup = (group: VisitorGroup) => rows.filter((row) => row.group === group);
  const [group, setGroup] = useState<VisitorGroup>(() =>
    inGroup("expected").length === 0 && inGroup("inside").length > 0 ? "inside" : "expected",
  );
  const insideCount = inGroup("inside").length;
  const shown = inGroup(group);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="sr-only">Your visitors</h2>
      <Segmented
        label="Which visitors?"
        options={[
          { value: "expected", label: "Expected" },
          { value: "inside", label: insideCount > 0 ? `Inside ${insideCount}` : "Inside" },
          { value: "past", label: "Past" },
        ]}
        value={group}
        onChange={setGroup}
      />
      {shown.length === 0 ? (
        <p className="px-4 py-8 text-center text-base text-balance text-navy/65">{EMPTY[group]}</p>
      ) : (
        <ul
          key={group}
          className="flex animate-[arrive_300ms_cubic-bezier(.2,.8,.2,1)_backwards] flex-col gap-2 motion-reduce:animate-none"
        >
          {shown.slice(0, PREVIEW_COUNT).map((row) => (
            <VisitorRowLink key={row.id} row={row} />
          ))}
        </ul>
      )}
      {shown.length > PREVIEW_COUNT ? (
        <Link href="/resident/visitors" className="flex h-12 items-center justify-center text-base font-semibold text-success">
          See all visitors
        </Link>
      ) : null}
    </section>
  );
}
