import type { ReactNode } from "react";
import { Check, X } from "lucide-react";

// Pairs a colour with an icon and words, so the answer never rests on
// telling lime from red.
export function AnswerBadge({ tone, children }: { tone: "go" | "stop"; children: ReactNode }) {
  const Icon = tone === "go" ? Check : X;
  return (
    <p className="flex items-center gap-3 text-xl font-semibold split:text-[22px]">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
          tone === "go" ? "bg-solid text-accent" : "bg-card text-danger"
        }`}
      >
        <Icon className="h-6 w-6" strokeWidth={3} aria-hidden="true" />
      </span>
      {children}
    </p>
  );
}

// Steps down for long names and reasons, so they wrap to a few lines
// instead of pushing the buttons off the screen.
export function AnswerHeadline({ children }: { children: string }) {
  const size =
    children.length > 34
      ? "text-[clamp(1.75rem,min(4vw,6.5vh),2.75rem)]"
      : children.length > 16
        ? "text-[clamp(2.25rem,min(5vw,8.5vh),3.5rem)]"
        : "text-[clamp(2.75rem,min(6.4vw,10vh),4.5rem)]";
  return (
    <h2 className={`mt-5 text-balance split:mt-[clamp(1rem,3vh,1.75rem)] font-semibold leading-[1.03] tracking-[-0.04em] break-words ${size}`}>{children}</h2>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[15px] text-navy/80">{label}</dt>
      <dd className="text-xl font-semibold leading-snug break-words">{children}</dd>
    </div>
  );
}

const leaf = "pointer-events-none absolute inset-y-0 w-[50.5%] will-change-transform";

// The gate itself. Lime means go: dark leaves slide apart to show it.
// Red means stop: red leaves shut across the panel.
export function GatePanel({ tone, children }: { tone: "go" | "stop"; children: ReactNode }) {
  return (
    <div className={`relative flex flex-1 flex-col ${tone === "go" ? "bg-accent" : "bg-card"}`}>
      {tone === "stop" ? (
        <>
          <div aria-hidden="true" className={`${leaf} left-0 bg-danger-solid animate-[gate-shut-left_200ms_cubic-bezier(.5,0,.9,.4)_both] motion-reduce:animate-none`} />
          <div aria-hidden="true" className={`${leaf} right-0 bg-danger-solid animate-[gate-shut-right_200ms_cubic-bezier(.5,0,.9,.4)_both] motion-reduce:animate-none`} />
        </>
      ) : null}
      <div
        className={`always-light relative flex flex-1 animate-[arrive_300ms_cubic-bezier(.2,.8,.2,1)_150ms_both] flex-col p-5 min-[380px]:p-6 motion-reduce:animate-none split:px-9 split:py-[clamp(1.25rem,4vh,2rem)] ${tone === "stop" ? "text-white" : ""}`}
      >
        {children}
      </div>
      {tone === "go" ? (
        <>
          <div aria-hidden="true" className={`${leaf} left-0 bg-panel animate-[gate-open-left_420ms_cubic-bezier(.7,0,.2,1)_both] motion-reduce:hidden`} />
          <div aria-hidden="true" className={`${leaf} right-0 bg-panel animate-[gate-open-right_420ms_cubic-bezier(.7,0,.2,1)_both] motion-reduce:hidden`} />
        </>
      ) : null}
    </div>
  );
}

// The pair of buttons along the bottom of an answer.
export function AnswerActions({ children }: { children: ReactNode }) {
  return (
    <div className="mt-auto grid grid-cols-1 gap-3 pt-6 min-[480px]:grid-cols-[1fr_minmax(9rem,12rem)]">{children}</div>
  );
}
