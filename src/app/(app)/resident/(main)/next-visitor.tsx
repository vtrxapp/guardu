import Link from "next/link";
import { Send } from "lucide-react";
import { formatPassCode, relativeDay, timeRange, upcomingVisit, type Now, type VisitorPass } from "@/lib/visitors";
import { buildPassMessage, buildWhatsAppLink } from "@/lib/whatsapp";

// The one thing a resident most often opens the app for: who is coming
// next, and their code.
export function NextVisitor({
  pass,
  now,
  estateName,
  houseLabel,
  residentName,
}: {
  pass: VisitorPass | null;
  now: Now;
  estateName: string;
  houseLabel: string;
  residentName: string;
}) {
  const date = pass ? upcomingVisit(pass, now) : null;

  if (!pass || !date) {
    return (
      <section className="rounded-[28px] bg-white/10 p-5">
        <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">Nobody expected</h2>
        <p className="mt-1.5 text-base text-white/75">
          Invite a visitor and their code shows here, ready to send on WhatsApp.
        </p>
      </section>
    );
  }

  const whatsappLink = buildWhatsAppLink(
    pass.visitor_phone,
    buildPassMessage(pass, estateName, houseLabel, residentName),
  );

  return (
    <section className="always-light relative animate-[arrive_300ms_cubic-bezier(.2,.8,.2,1)_backwards] rounded-[28px] bg-accent p-5 motion-reduce:animate-none">
      <h2>
        <span className="block text-[15px] font-semibold">Next at the gate</span>
        {/* Stretched over the whole card, so anywhere but Send opens the pass. */}
        <Link
          href={`/resident/passes/${pass.id}`}
          className="mt-0.5 block text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] break-words after:absolute after:inset-0 after:rounded-[28px]"
        >
          {pass.visitor_name}
        </Link>
      </h2>
      <p className="mt-1 text-base">
        {relativeDay(date, now.today)}, {timeRange(pass)}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <p className="font-mono text-[34px] leading-none font-semibold tracking-[-0.02em]">{formatPassCode(pass.code)}</p>
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Send ${pass.visitor_name}'s code on WhatsApp`}
          className="relative z-10 flex h-12 items-center gap-2 rounded-full bg-solid px-5 text-base font-semibold text-white transition-transform duration-100 active:scale-95"
        >
          <Send className="h-[18px] w-[18px]" aria-hidden="true" />
          Send
        </a>
      </div>
    </section>
  );
}
