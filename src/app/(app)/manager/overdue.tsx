import Link from "next/link";
import { Phone } from "lucide-react";
import { VisitStatus } from "@/components/visit-status";
import type { VisitView } from "@/lib/gate-log";
import { logHref } from "@/lib/log-filter";
import { firstName, keepTimesTogether, midSentence } from "@/lib/visitors";

const MOST = 5;

type OverdueVisit = VisitView & { resident: { full_name: string; phone: string | null } | null };

// Visitors who should have left by now, and who to ring about each. Only a
// guard at the gate can sign them out.
export function Overdue({ visits }: { visits: OverdueVisit[] }) {
  return (
    <section className="rounded-[26px] bg-card px-2 pt-5 pb-2">
      <h2 className="px-4 pb-2 text-lg font-semibold">Past their leaving time</h2>
      <ul>
        {visits.slice(0, MOST).map((visit) => (
          <li key={visit.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy/10 px-4 py-3.5 text-[15px]">
            <div className="min-w-0 flex-[1_1_12rem]">
              <p className="text-base font-semibold">{visit.name}</p>
              <p className="text-navy/65">
                {visit.house}, {keepTimesTogether(`in since ${midSentence(visit.time)}`)}
              </p>
              {visit.detail ? <p className="text-navy/65">{keepTimesTogether(visit.detail)}</p> : null}
            </div>
            <VisitStatus tone={visit.tone}>{visit.status}</VisitStatus>
            {visit.resident?.phone ? (
              <a
                href={`tel:${visit.resident.phone}`}
                className="flex h-11 items-center gap-2 rounded-full bg-well px-4 text-[15px] font-semibold transition-transform duration-100 active:scale-[0.98]"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call {firstName(visit.resident.full_name)}
              </a>
            ) : null}
          </li>
        ))}
      </ul>
      {visits.length > MOST ? (
        <Link
          href={logHref({ status: "overdue" })}
          className="mx-2 flex h-12 items-center justify-center rounded-full text-[15px] font-semibold text-success hover:bg-navy/5"
        >
          See all {visits.length}
        </Link>
      ) : null}
    </section>
  );
}
