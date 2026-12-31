"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Car, LogOut, Phone } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SearchBox } from "@/components/search-box";
import { useToast } from "@/components/toast-provider";
import { VisitStatus } from "@/components/visit-status";
import type { VisitView } from "@/lib/gate-log";
import { firstName, keepTimesTogether, midSentence } from "@/lib/visitors";
import { signOutWithoutCode } from "../actions";

type InsideVisit = VisitView & { resident: { full_name: string; phone: string | null } | null };

const SEARCH_FROM = 6;

const action =
  "flex h-12 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold transition-transform duration-100 active:scale-[0.98]";

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");

function VisitCard({ visit }: { visit: InsideVisit }) {
  const { showToast } = useToast();
  const router = useRouter();
  const who = firstName(visit.name);

  async function signOut() {
    const res = await signOutWithoutCode(visit.id).catch(() => null);
    if (res?.ok) showToast("success", `${visit.name} has left`);
    else showToast("error", res?.message ?? "Something went wrong. Please try again.");
    // Either way the list is out of date: they've gone, or someone else signed them out.
    router.refresh();
  }

  return (
    <li className="flex flex-col gap-4 rounded-[24px] bg-well p-4 min-[380px]:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl leading-snug font-semibold break-words">{visit.name}</h2>
          <p className="text-base text-navy/75">{visit.house}</p>
        </div>
        <VisitStatus tone={visit.tone}>{visit.status}</VisitStatus>
      </div>
      <div className="text-base leading-snug">
        <p>{keepTimesTogether(`In since ${midSentence(visit.time)}`)}</p>
        {visit.detail ? <p className="font-semibold">{keepTimesTogether(visit.detail)}</p> : null}
        {visit.plate ? (
          <p className="mt-1 flex items-center gap-1.5 text-navy/75">
            <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
            {visit.plate}
          </p>
        ) : null}
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        <ConfirmDialog
          triggerLabel="They've left"
          triggerIcon={<LogOut className="h-5 w-5" aria-hidden="true" />}
          triggerClassName={`${action} flex-auto bg-solid text-white`}
          title={`Has ${who} left?`}
          description={`Only sign them out once you've seen them go. The log will show that no exit code was checked.`}
          confirmLabel="Yes, sign out"
          cancelLabel="Not yet"
          confirmVariant="primary"
          onConfirm={signOut}
        />
        {visit.resident?.phone ? (
          <a href={`tel:${visit.resident.phone}`} className={`${action} flex-auto bg-card`}>
            <Phone className="h-5 w-5" aria-hidden="true" />
            Call {firstName(visit.resident.full_name)}
          </a>
        ) : null}
      </div>
    </li>
  );
}

// Everyone inside, whoever is overdue first.
export function InsideList({ visits }: { visits: InsideVisit[] }) {
  const [search, setSearch] = useState("");
  const overdue = visits.filter((v) => v.tone === "overdue").length;
  const needle = squash(search);
  const shown = visits.filter((v) => [v.name, v.house, v.plate ?? ""].some((text) => squash(text).includes(needle)));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h1 className="text-[28px] leading-[1.05] font-semibold tracking-[-0.035em] split:text-[40px]">Inside now</h1>
          <p className="mt-2 text-base text-navy/65">
            {visits.length === 0
              ? "Nobody"
              : `${visits.length} ${visits.length === 1 ? "visitor" : "visitors"}${overdue > 0 ? `, ${overdue} past their leaving time` : ""}`}
          </p>
        </div>
        {visits.length >= SEARCH_FROM ? (
          <SearchBox
            className="w-full split:w-80"
            label="Search who is inside"
            placeholder="Name, house or plate"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        ) : null}
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
          <p className="text-xl font-semibold">{visits.length === 0 ? "Nobody is inside" : "Nobody matches that"}</p>
          <p className="mt-1.5 text-base text-navy/65">
            {visits.length === 0
              ? "Everyone you let in shows here until they're signed out."
              : "Try part of a name, a house or a number plate."}
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((visit) => (
            <VisitCard key={visit.id} visit={visit} />
          ))}
        </ul>
      )}
    </>
  );
}
