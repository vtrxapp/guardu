import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { X } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatHarareClockTime, formatHarareDate, harareDateOf, harareNowTime, harareToday } from "@/lib/time";
import { describeVisit, hasOpenVisit, keepTimesTogether, visitorGroup } from "@/lib/visitors";
import { PHONE_VISIT_COLUMNS, toPhoneVisitor } from "../../load-visitors";
import { ExitCodeCard } from "../../passes/[id]/exit-code-card";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Someone the resident agreed to by phone. There's no pass to show, only the
// visit: when they came in, and what they need to leave.
export default async function PhoneVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile, estateName } = await requireProfile();
  if (profile.role !== "resident") {
    redirect(`/${profile.role}`);
  }
  if (!UUID.test(id)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("entry_log")
    .select(`${PHONE_VISIT_COLUMNS}, house:houses(label), guard:profiles!entry_log_guard_id_fkey(full_name)`)
    .eq("id", id)
    .eq("approved_by", profile.id)
    .is("pass_id", null)
    .eq("result", "allowed")
    .maybeSingle();
  if (error) {
    console.error("Failed to load a phone visit", error);
    throw new Error("Could not load this visit.");
  }
  if (!data) {
    notFound();
  }

  const now = { today: harareToday(), time: harareNowTime() };
  const visitor = toPhoneVisitor(data);
  const inside = visitorGroup(visitor, now) === "inside";
  const { house, guard } = data as unknown as { house: { label: string } | null; guard: { full_name: string } | null };

  const details: [string, string][] = [
    ...(visitor.visitor_phone ? [["WhatsApp", visitor.visitor_phone] as [string, string]] : []),
    ...(visitor.vehicle_plate ? [["Number plate", visitor.vehicle_plate] as [string, string]] : []),
    ["House", house?.label ?? ""],
    ["Let in", `${formatHarareDate(harareDateOf(data.time_in))}, ${formatHarareClockTime(data.time_in)}`],
    ["How", "You said yes by phone"],
    ...(guard ? [["Guard", guard.full_name] as [string, string]] : []),
  ];

  return (
    <main className={`flex flex-1 flex-col ${inside ? "always-light bg-accent" : "bg-bg"}`}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <header>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[17px] font-semibold">{inside ? "Inside now" : "Past visit"}</p>
            <Link
              href="/resident"
              aria-label="Close"
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-100 active:scale-95 ${
                inside ? "bg-solid text-white" : "bg-card"
              }`}
            >
              <X className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </div>
          <h1
            className={`mt-2 leading-[1.05] font-semibold tracking-[-0.03em] text-balance break-words ${
              visitor.visitor_name.length > 22 ? "text-[30px]" : "text-[40px]"
            }`}
          >
            {visitor.visitor_name}
          </h1>
          <p className="mt-2 text-[17px] leading-snug">{keepTimesTogether(describeVisit(visitor, now))}</p>
        </header>

        {hasOpenVisit(visitor) ? (
          <ExitCodeCard
            entryLogId={visitor.id}
            code={visitor.visit!.exitCode}
            visitorName={visitor.visitor_name}
            visitorPhone={visitor.visitor_phone}
            estateName={estateName}
          />
        ) : null}

        <dl className="flex flex-col gap-3 rounded-[28px] bg-card px-5 py-5">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-[15px] text-navy/65">{label}</dt>
              <dd className="min-w-0 text-right text-base font-medium break-words">{keepTimesTogether(value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </main>
  );
}
