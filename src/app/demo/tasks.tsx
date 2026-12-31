import { Check } from "lucide-react";
import type { DemoState, DemoTrick } from "@/lib/demo-gate";

const TRICKS: { trick: DemoTrick; label: string; note: string }[] = [
  { trick: "guess", label: "Guess a code", note: "A stranger makes one up" },
  { trick: "used", label: "Use a code twice", note: "A friend passes theirs on" },
  { trick: "early", label: "Come a day early", note: "Right code, wrong day" },
  { trick: "blocked", label: "Send someone blocked", note: "They're on the estate's list" },
];

function Tick({ done }: { done: boolean }) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${
        done ? "bg-accent" : "bg-bg"
      }`}
    >
      {done ? <Check className="h-4.5 w-4.5" strokeWidth={3} aria-hidden="true" /> : null}
      {done ? <span className="sr-only">Done.</span> : null}
    </span>
  );
}

// Four ways to cheat the gate. Each sends someone up to the guard.
export function Tasks({ state, onTrick }: { state: DemoState; onTrick: (trick: DemoTrick) => void }) {
  const stopped = TRICKS.filter(({ trick }) => state.done.includes(trick)).length;
  const someoneCameIn = state.done.includes("in");

  return (
    <section aria-labelledby="tricks" className="rounded-[32px] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="tricks" className="text-xl font-semibold tracking-[-0.02em]">
          Now try to get past the guard
        </h2>
        <p role="status" className="text-base text-navy/65">
          {stopped === TRICKS.length ? "All 4 stopped. The gate held." : `${stopped} of ${TRICKS.length} stopped`}
        </p>
      </div>
      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {TRICKS.map(({ trick, label, note }) => {
          const waiting = trick === "used" && !someoneCameIn;
          return (
            <li key={trick}>
              <button
                type="button"
                disabled={waiting}
                onClick={() => onTrick(trick)}
                className="flex min-h-[4.5rem] w-full items-center gap-3.5 rounded-[22px] border-2 border-navy/10 px-4 py-3 text-left transition-colors duration-150 enabled:hover:border-navy/30 enabled:active:bg-navy/5 disabled:border-transparent disabled:bg-bg/60"
              >
                <Tick done={state.done.includes(trick)} />
                <span>
                  <span className="block text-[17px] leading-snug font-semibold">{label}</span>
                  <span className="block text-[15px] leading-snug text-navy/65">
                    {waiting ? "Let a visitor in first" : note}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
