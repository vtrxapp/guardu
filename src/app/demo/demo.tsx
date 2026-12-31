"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { MessageCircle, RotateCcw } from "lucide-react";
import { GateScreen, type Practice } from "@/app/(app)/guard/gate-screen";
import { Button } from "@/components/button";
import { LogoBadge } from "@/components/logo";
import { Segmented } from "@/components/segmented";
import { createDemoGate, DEMO_RESIDENT, type DemoTrick } from "@/lib/demo-gate";
import { firstName } from "@/lib/visitors";
import { buildWhatsAppLink, COMPANY_PHONE } from "@/lib/whatsapp";
import { AtTheGate } from "./at-the-gate";
import { ResidentPhone } from "./resident-phone";
import { Tasks } from "./tasks";

const CONTACT_MESSAGE = "Hi, I tried the Vaultex demo and I'd like to know more.";

type Side = "resident" | "guard";

const roundLink =
  "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-base font-semibold transition-colors duration-150 hover:bg-white/60";

export function Demo({ signInUrl }: { signInUrl: string }) {
  const [demo] = useState(createDemoGate);
  const state = useSyncExternalStore(demo.subscribe, demo.get, demo.get);
  // On a phone only one side fits, so people switch between them. On a wide
  // screen both are there and this is ignored.
  const [side, setSide] = useState<Side>("resident");
  // Bumped to start the guard's screen afresh.
  const [round, setRound] = useState(0);
  const [practice] = useState<Practice>(() => ({
    gate: demo,
    scan: () => demo.get().visitor?.code ?? null,
    CallPanel: CallNote,
  }));

  function goTo(next: Side) {
    setSide(next);
    window.scrollTo({ top: 0 });
  }

  function startAgain() {
    demo.reset();
    setRound(round + 1);
    goTo("resident");
  }

  function sendTrick(trick: DemoTrick) {
    demo.sendTrick(trick);
    // The guard's screen may still be showing the last answer.
    setRound(round + 1);
    goTo("guard");
  }

  return (
    <main className="flex flex-1 flex-col bg-bg px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-navy sm:px-6">
      <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-4">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="rounded-full">
            <LogoBadge className="h-5" still />
          </Link>
          <div className="flex gap-2">
            <button type="button" onClick={startAgain} aria-label="Start again" className={`${roundLink} max-sm:w-12 max-sm:px-0`}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span className="max-sm:hidden">Start again</span>
            </button>
            <Link href={signInUrl} className={roundLink}>
              Sign in
            </Link>
          </div>
        </header>

        <div className="flex flex-col gap-x-8 gap-y-1 xl:flex-row xl:items-end xl:justify-between">
          <h1 className="text-[28px] leading-[1.08] font-semibold tracking-[-0.035em] text-balance sm:text-[38px]">
            Make a code. Then be the guard.
          </h1>
          <p className="text-base text-pretty text-navy/65 xl:pb-1.5">
            A pretend estate. Nothing you do here is saved or sent to anyone.
          </p>
        </div>

        <div className="xl:hidden">
          <Segmented
            label="Whose side do you want to see?"
            options={[
              { value: "resident", label: "Resident" },
              { value: "guard", label: "Guard" },
            ]}
            value={side}
            onChange={goTo}
          />
        </div>

        <div className="grid flex-1 gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <section
            aria-label={`${firstName(DEMO_RESIDENT)}'s phone`}
            className={`mx-auto w-full max-w-[27rem] flex-col ${side === "resident" ? "flex" : "hidden xl:flex"}`}
          >
            <ResidentPhone demo={demo} state={state} onGoToGate={() => goTo("guard")} />
          </section>

          <section
            aria-label="The guard at the gate"
            className={`min-w-0 flex-col gap-3 ${side === "guard" ? "flex" : "hidden xl:flex"}`}
          >
            <AtTheGate state={state} onSeePhone={() => goTo("resident")} />
            <div className="flex flex-1 flex-col split:min-h-[40rem]">
              <GateScreen key={round} houses={[]} lastChecks={state.lastChecks} practice={practice} />
            </div>
          </section>
        </div>

        <Tasks state={state} onTrick={sendTrick} />

        <section className="flex flex-col gap-5 rounded-[32px] bg-navy p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="text-2xl leading-tight font-semibold tracking-[-0.03em]">Want this at your gate?</h2>
            <p className="mt-1.5 text-base text-white/75">
              Vaultex is built by{" "}
              <a href="https://zvikolabz.dev" className="font-semibold text-white underline underline-offset-2">
                zvikolabz.dev
              </a>
              . Tell us about your estate.
            </p>
          </div>
          <a
            href={buildWhatsAppLink(COMPANY_PHONE, CONTACT_MESSAGE)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 shrink-0 items-center justify-center gap-2.5 rounded-full bg-accent px-7 text-lg font-semibold text-navy transition-colors duration-150 hover:bg-accent/90"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            Chat on WhatsApp
          </a>
        </section>
      </div>
    </main>
  );
}

function CallNote({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-1 flex-col p-6 split:px-9 split:py-8">
      <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] split:text-[34px]">Call the resident</h2>
      <p className="mt-3 max-w-[34rem] text-lg leading-snug text-pretty">
        On the real screen the guard picks the house and phones the resident from here. The resident reads out the
        code, or says yes or no and the guard writes down who came.
      </p>
      <p className="mt-3 text-base text-navy/65">There&apos;s nobody to call in the demo.</p>
      <div className="mt-auto pt-6">
        <Button variant="secondary" size="xl" onClick={onBack}>
          Back to the keypad
        </Button>
      </div>
    </div>
  );
}
