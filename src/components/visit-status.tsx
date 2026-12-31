import { AlertCircle } from "lucide-react";
import type { VisitTone } from "@/lib/gate-log";

const TONES: Record<VisitTone, string> = {
  inside: "bg-inside text-inside-ink",
  overdue: "bg-alert text-alert-ink",
  gone: "bg-well text-navy/75",
  away: "bg-alert text-alert-ink",
};

// The small pill that says where a visitor is. An overdue one carries an icon
// too, so it stands out without relying on colour.
export function VisitStatus({ tone, children }: { tone: VisitTone; children: string }) {
  return (
    <span
      className={`inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {tone === "overdue" ? <AlertCircle className="-ml-1 h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
