import type { VisitTone } from "@/lib/gate-log";

const TONES: Record<VisitTone, string> = {
  inside: "bg-inside text-inside-ink",
  gone: "bg-well text-navy/75",
  away: "bg-alert text-alert-ink",
};

// The small pill that says where a visitor is.
export function VisitStatus({ tone, children }: { tone: VisitTone; children: string }) {
  return (
    <span
      className={`inline-flex min-h-[30px] shrink-0 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
