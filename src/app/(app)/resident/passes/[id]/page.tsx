import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { MessageCircle, UserPlus, X } from "lucide-react";
import { PassCodeChip } from "@/components/pass-code-chip";
import { ShareQrButton } from "@/components/share-qr-button";
import { requireProfile } from "@/lib/auth";
import { STATUS_LABELS } from "@/lib/pass-status";
import { createClient } from "@/lib/supabase/server";
import { formatHarareDate, formatTime12h, harareIso, harareNowTime, harareToday } from "@/lib/time";
import { describeDays, describeVisit, hasOpenVisit, keepTimesTogether, moment, overdueBy, relativeDay, timeRange, visitorGroup } from "@/lib/visitors";
import { buildPassMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { PASS_COLUMNS, toVisitorPass } from "../../load-visitors";
import { ExitCodeCard } from "./exit-code-card";
import { PassControls } from "./pass-controls";
import { StayCard } from "./stay-card";

const leaf = "pointer-events-none fixed inset-y-0 z-40 w-[50.5%] bg-solid will-change-transform motion-reduce:hidden";

export default async function PassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;
  const { profile, estateName } = await requireProfile();

  if (profile.role !== "resident") {
    redirect(`/${profile.role}`);
  }

  const supabase = await createClient();
  const [{ data }, { count: devices }] = await Promise.all([
    supabase
      .from("visitor_passes")
      .select(
        `${PASS_COLUMNS}, house:houses(label)`,
      )
      .eq("id", id)
      .eq("resident_id", profile.id)
      .eq("visits.result", "allowed")
      .order("time_in", { referencedTable: "visits", ascending: false })
      .limit(1, { referencedTable: "visits" })
      .single(),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("profile_id", profile.id),
  ]);

  if (!data) {
    notFound();
  }

  const now = { today: harareToday(), time: harareNowTime() };
  const pass = toVisitorPass(data, now);
  const { data: linked } = pass.linked_pass_id
    ? await supabase
        .from("visitor_passes")
        .select("visitor_name")
        .eq("id", pass.linked_pass_id)
        .eq("resident_id", profile.id)
        .maybeSingle()
    : { data: null };

  const house = (data as unknown as { house: { label: string } | { label: string }[] | null }).house;
  const houseLabel = (Array.isArray(house) ? house[0] : house)?.label ?? "";
  const leaving = pass.pass_kind === "exit";
  const usable = pass.display === "active" || pass.display === "upcoming";
  const justCreated = created === "1" && usable && !pass.visit;
  const inside = visitorGroup(pass, now) === "inside";

  const heading = justCreated
    ? leaving
      ? "Exit code ready"
      : "Pass ready"
    : inside
      ? "Inside now"
      : leaving && usable
        ? "Exit code"
        : usable
          ? "Visitor pass"
          : STATUS_LABELS[pass.display];

  const details: [string, string][] = [
    ["WhatsApp", pass.visitor_phone],
    ...(pass.vehicle_plate ? [["Number plate", pass.vehicle_plate] as [string, string]] : []),
    ["House", houseLabel],
    ...(pass.pass_type === "one_visit"
      ? [["Day", formatHarareDate(pass.valid_from)] as [string, string]]
      : ([
          ["Days", describeDays(pass.recurring_days)],
          ["Dates", `${formatHarareDate(pass.valid_from)} to ${formatHarareDate(pass.valid_until)}`],
        ] as [string, string][])),
    ...(pass.pass_type === "one_visit" && pass.valid_until > pass.valid_from
      ? ([
          ["Arriving", formatTime12h(pass.arrival_time_start)],
          ["Leaving by", `${formatHarareDate(pass.valid_until)}, ${formatTime12h(pass.arrival_time_end)}`],
        ] as [string, string][])
      : [[leaving ? "Can leave" : "Expected", timeRange(pass)] as [string, string]]),
    ...(linked ? [["Entry code", `Linked to ${linked.visitor_name}'s`] as [string, string]] : []),
  ];

  const qrDataUrl = usable
    ? await QRCode.toDataURL(pass.code, { margin: 1, width: 480, color: { dark: "#10130f", light: "#ffffff" } })
    : null;

  return (
    <main className={`flex flex-1 flex-col ${usable || inside ? "always-light bg-accent" : "bg-bg"}`}>
      {justCreated ? (
        <>
          <div aria-hidden="true" className={`${leaf} left-0 animate-[gate-open-left_560ms_cubic-bezier(.7,0,.2,1)_120ms_both]`} />
          <div aria-hidden="true" className={`${leaf} right-0 animate-[gate-open-right_560ms_cubic-bezier(.7,0,.2,1)_120ms_both]`} />
        </>
      ) : null}

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <header>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[17px] font-semibold">{heading}</p>
            <Link
              href="/resident"
              aria-label="Close"
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-100 active:scale-95 ${
                usable || inside ? "bg-solid text-white" : "bg-card"
              }`}
            >
              <X className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </div>
          <h1
            className={`mt-2 leading-[1.05] font-semibold tracking-[-0.03em] text-balance break-words ${
              pass.visitor_name.length > 22 ? "text-[30px]" : "text-[40px]"
            }`}
          >
            {pass.visitor_name}
          </h1>
          <p className="mt-2 text-[17px] leading-snug">{keepTimesTogether(describeVisit(pass, now))}</p>
        </header>

        {inside && pass.visit?.dueOutAt ? (
          <StayCard
            entryLogId={pass.visit.id}
            visitorName={pass.visitor_name}
            due={moment(pass.visit.dueOutAt, now.today)}
            dueDate={harareIso(pass.visit.dueOutAt).slice(0, 10)}
            overdue={overdueBy(pass, now)}
            today={now.today}
          />
        ) : null}

        {hasOpenVisit(pass) && pass.visit ? (
          <ExitCodeCard
            entryLogId={pass.visit.id}
            code={pass.visit.exitCode}
            visitorName={pass.visitor_name}
            visitorPhone={pass.visitor_phone}
            estateName={estateName}
          />
        ) : null}

        {usable && qrDataUrl ? (
          <>
            <section
              aria-label={leaving ? "Exit code" : "Entry code"}
              className="flex flex-col items-center gap-4 rounded-[32px] bg-card px-4 pt-6 pb-5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={`QR code for ${pass.code}`} width={216} height={216} />
              <PassCodeChip code={pass.code} />
            </section>

            <p className="text-center text-base leading-snug text-balance">
              {leaving ? "They show this to the guard when they leave. " : ""}
              {pass.pass_type === "one_visit"
                ? "Works once."
                : `Works ${describeDays(pass.recurring_days) === "Every day" ? "every day" : `on ${describeDays(pass.recurring_days)}`} until ${relativeDay(pass.valid_until, now.today)}.`}{" "}
              {leaving ? null : (devices ?? 0) > 0 ? (
                "You'll get a notification when they arrive."
              ) : (
                <>
                  Want to know when they arrive?{" "}
                  <Link href="/settings" className="font-semibold underline underline-offset-2">
                    Turn on notifications
                  </Link>
                </>
              )}
            </p>

            <div className="flex flex-col gap-2.5">
              <a
                href={buildWhatsAppLink(
                  pass.visitor_phone,
                  buildPassMessage(pass, estateName, houseLabel, profile.full_name),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-[58px] items-center justify-center gap-2.5 rounded-full bg-solid text-lg font-semibold text-white transition-transform duration-100 active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                Send on WhatsApp
              </a>
              <ShareQrButton qrDataUrl={qrDataUrl} visitorName={pass.visitor_name} code={pass.code} />
              <p className="text-center text-[15px] leading-snug text-balance text-navy/80">
                WhatsApp sends the code as text. Share the image if they&apos;d rather have the QR.
              </p>
            </div>
          </>
        ) : null}

        {/* Someone who never came can be given another day on the same code. */}
        {usable || (pass.display === "expired" && pass.pass_type === "one_visit") ? (
          <PassControls
            passId={pass.id}
            visitorName={pass.visitor_name}
            schedule={{
              date: pass.valid_from,
              leaveDate: pass.valid_until,
              start: pass.arrival_time_start.slice(0, 5),
              end: pass.arrival_time_end.slice(0, 5),
            }}
            today={now.today}
            repeat={pass.pass_type === "recurring"}
            leaving={leaving}
          />
        ) : null}

        <dl className="flex flex-col gap-3 rounded-[28px] bg-card px-5 py-5">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-[15px] text-navy/65">{label}</dt>
              <dd className="min-w-0 text-right text-base font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>

        {!usable && !leaving ? (
          <Link
            href={`/resident/new?pass=${pass.id}`}
            className="flex h-[58px] items-center justify-center gap-2.5 rounded-full bg-solid text-lg font-semibold text-white transition-transform duration-100 active:scale-[0.98]"
          >
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            Invite again
          </Link>
        ) : null}
      </div>
    </main>
  );
}
