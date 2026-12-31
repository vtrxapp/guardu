"use client";

import { useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { Check, ChevronRight, PhoneCall, ShieldCheck, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { REASON_LABELS, type GateReason } from "@/lib/gate-check";
import { formatHarareClockTime } from "@/lib/time";

export type GateApprovalRow = {
  id: string;
  visitor_name: string;
  result: "allowed" | "denied";
  reason: string | null;
  time_in: string;
  guard: { full_name: string; avatar_url: string | null } | null;
};

function reasonLabel(reason: string | null): string {
  if (!reason) return "";
  return REASON_LABELS[reason as GateReason] ?? reason;
}

const REVEAL_THRESHOLD = 60;

// Visitors a resident said yes (or no) to by phone, with no code
// involved - today's only. Tucked away by default behind a swipe,
// since it's not something a resident needs to see every time they open
// the app the way their own passes are; swipe right (or tap) to view it,
// tap again to put it away.
export function GateApprovalList({ approvals }: { approvals: GateApprovalRow[] }) {
  const [expanded, setExpanded] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef<number | null>(null);

  if (approvals.length === 0) {
    return null;
  }

  function handlePointerDown(e: PointerEvent<HTMLButtonElement>) {
    startXRef.current = e.clientX;
    setDragging(true);
  }

  function handlePointerMove(e: PointerEvent<HTMLButtonElement>) {
    if (!dragging || startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    setDragX(Math.max(0, delta));
  }

  function endDrag() {
    if (!dragging) return;
    setDragging(false);
    startXRef.current = null;
    if (dragX > REVEAL_THRESHOLD) {
      setExpanded(true);
    }
    setDragX(0);
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          transform: `translateX(${dragX}px)`,
          transition: dragging ? "none" : "transform 200ms ease-out",
          touchAction: "pan-y",
        }}
        className="swipe-hint flex min-h-14 items-center justify-between gap-3 rounded-[22px] bg-card px-4 py-3 text-left motion-reduce:animate-none"
      >
        <span className="flex items-center gap-3 text-base font-semibold">
          <PhoneCall className="h-5 w-5 shrink-0 text-navy/65" aria-hidden="true" />
          {approvals.length === 1 ? "1 visitor" : `${approvals.length} visitors`} you answered for by phone today
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-navy/40" aria-hidden="true" />
      </button>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold">Answered by phone today</h2>
        <button type="button" onClick={() => setExpanded(false)} className="-mr-3 h-11 px-3 text-base font-semibold text-success">
          Hide
        </button>
      </div>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {approvals.map((entry) => {
          const allowed = entry.result === "allowed";
          return (
            <li key={entry.id} className="relative flex items-start gap-3 rounded-[22px] bg-card px-3.5 py-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  allowed ? "bg-accent text-ink" : "bg-danger/10 text-danger"
                }`}
              >
                {allowed ? (
                  <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <X className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1 text-[15px] leading-snug text-navy/65">
                <p className="text-[17px] font-semibold break-words text-navy">{entry.visitor_name}</p>
                <p>
                  {allowed ? "Let in" : "Turned away"} at {formatHarareClockTime(entry.time_in)}
                </p>
                {allowed ? null : <p className="text-danger">{reasonLabel(entry.reason)}</p>}
                <p className="mt-1 flex items-center gap-1.5">
                  <Avatar
                    src={entry.guard?.avatar_url}
                    size={18}
                    fallback={<ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  />
                  Guard: {entry.guard?.full_name ?? "Unknown guard"}
                </p>
                {allowed ? (
                  // Stretched over the whole row, so anywhere opens the visit.
                  <Link
                    href={`/resident/visits/${entry.id}`}
                    aria-label={`Open ${entry.visitor_name}'s visit`}
                    className="after:absolute after:inset-0 after:rounded-[22px]"
                  />
                ) : null}
              </div>
              {allowed ? <ChevronRight className="h-5 w-5 shrink-0 self-center text-navy/40" aria-hidden="true" /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
