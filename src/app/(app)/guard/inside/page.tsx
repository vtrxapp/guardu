import { redirect } from "next/navigation";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { TimedRefresh } from "@/components/timed-refresh";
import { requireProfile } from "@/lib/auth";
import { describeVisitRow } from "@/lib/gate-log";
import { loadInside } from "@/lib/log-query";
import { harareNowTime, harareToday } from "@/lib/time";
import { InsideList } from "./inside-list";

export default async function InsidePage() {
  const { profile } = await requireProfile();
  if (profile.role !== "guard") {
    redirect(`/${profile.role}`);
  }

  const now = { today: harareToday(), time: harareNowTime() };
  const rows = await loadInside(profile.estate_id);

  return (
    <section className="flex flex-1 flex-col rounded-[32px] bg-white p-5 min-[380px]:p-6 split:px-9 split:py-8">
      <RealtimeRefresh table="entry_log" filter={`estate_id=eq.${profile.estate_id}`} />
      <TimedRefresh />
      <InsideList
        visits={rows.map((row) => ({
          ...describeVisitRow(row, now),
          resident: row.pass?.resident ?? row.approver,
        }))}
      />
    </section>
  );
}
