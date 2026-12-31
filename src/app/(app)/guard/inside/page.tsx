import { redirect } from "next/navigation";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { requireProfile } from "@/lib/auth";
import { describeVisitRow } from "@/lib/gate-log";
import { loadInside, loadSaidLeft } from "@/lib/log-query";
import { harareDayRangeUtc, harareToday } from "@/lib/time";
import { keepTimesTogether } from "@/lib/visitors";
import { InsideList } from "./inside-list";

export default async function InsidePage() {
  const { profile } = await requireProfile();
  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  const today = harareToday();
  const [rows, saidLeft] = await Promise.all([
    loadInside(profile.estate_id),
    loadSaidLeft(profile.estate_id, harareDayRangeUtc(today).start),
  ]);

  return (
    <section className="flex flex-1 flex-col rounded-[32px] bg-card p-5 min-[380px]:p-6 split:px-9 split:py-8">
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      <InsideList
        visits={rows.map((row) => ({
          ...describeVisitRow(row, today),
          resident: row.pass?.resident ?? row.approver,
        }))}
      />
      {saidLeft.length > 0 ? (
        <section className="mt-8 border-t border-navy/10 pt-5">
          <h2 className="text-lg font-semibold">Residents say they&apos;ve already left</h2>
          <ul className="mt-1">
            {saidLeft.map((row) => {
              const visit = describeVisitRow(row, today);
              return (
                <li key={row.id} className="flex items-baseline justify-between gap-4 border-b border-navy/10 py-3 last:border-b-0">
                  <p className="min-w-0 text-base">
                    <span className="font-semibold break-words">{visit.name}</span>
                    <span className="block text-navy/75">
                      {[visit.house, visit.plate].filter(Boolean).join(", ")}
                    </span>
                  </p>
                  <p className="shrink-0 text-base text-navy/75">{keepTimesTogether(visit.status)}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
