"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Phone, X } from "lucide-react";
import {
  checkCode,
  checkExitCode,
  confirmEntry,
  confirmExit,
  type CheckCodeResult,
  type CheckExitCodeResult,
  type HouseOption,
} from "./actions";
import { AnswerActions, AnswerBadge, AnswerHeadline, Fact, GatePanel } from "./answer-panel";
import { CallResident } from "./call-resident";
import { CodePad, type Direction } from "./code-pad";
import { LastChecks } from "./last-checks";
import { QrScanner } from "./qr-scanner";
import { Button } from "@/components/button";
import { REASON_LABELS, type GateReason } from "@/lib/gate-check";
import type { GateLogEntry } from "@/lib/gate-log";
import { describeValidWindow, formatHarareDateShort, formatHarareDateTime, formatTime12h } from "@/lib/time";

type View =
  | { kind: "idle"; error?: string }
  | { kind: "checking" }
  | { kind: "scanning" }
  | { kind: "call" }
  | { kind: "entry"; result: CheckCodeResult }
  | { kind: "exit"; result: CheckExitCodeResult }
  | { kind: "done"; ok: boolean; text: string };

const DONE_VISIBLE_MS = 6000;

const CHECK_THE_DIGITS = "Check the digits with the visitor and try again.";

// What to do about each refusal. Null where the reason already says it.
const ENTRY_ADVICE: Record<GateReason, string | null> = {
  not_found: "Check the digits with the visitor and try again, or call the resident they are here to see.",
  wrong_direction: "If they are leaving, switch to Leaving and enter it again. To come in they need an entry code.",
  cancelled: "The resident cancelled it. If the visitor is expected, the resident can send a new one.",
  used: "If the visitor is expected, the resident can send a new one.",
  blocked: "Do not let them in. Contact the estate manager.",
  not_yet_valid: null,
  expired: null,
  verification_unavailable: null,
};

const EXIT_ADVICE: Record<GateReason, string | null> = {
  ...ENTRY_ADVICE,
  not_found: `${CHECK_THE_DIGITS} The resident can send an exit code from their phone.`,
  wrong_direction: "If they are arriving, switch to Arriving and enter it again.",
  used: "The resident can send a new exit code from their phone.",
};

const RATE_LIMITED = { headline: "Too many wrong tries", advice: "Wait a minute before trying again." };

export function GateScreen({ houses, lastChecks }: { houses: HouseOption[]; lastChecks: GateLogEntry[] | null }) {
  const [direction, setDirection] = useState<Direction>("in");
  const [code, setCode] = useState("");
  const [view, setView] = useState<View>({ kind: "idle" });
  const [submitting, setSubmitting] = useState<"allow" | "deny" | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [callFormOpen, setCallFormOpen] = useState(false);

  // Bumped on every check and every reset, so a response from a superseded
  // request (the guard moved on while it was still in flight) can tell it's
  // stale and get ignored instead of overwriting something newer.
  const requestRef = useRef(0);

  const reset = useCallback((error?: string) => {
    requestRef.current++;
    setCode("");
    setDecisionError(null);
    setCallFormOpen(false);
    setView({ kind: "idle", error });
  }, []);

  const submitCode = useCallback(
    async (value: string, forDirection: Direction) => {
      const requestId = ++requestRef.current;
      setDecisionError(null);
      setView({ kind: "checking" });
      try {
        const next: View =
          forDirection === "in"
            ? { kind: "entry", result: await checkCode(value) }
            : { kind: "exit", result: await checkExitCode(value) };
        if (requestRef.current === requestId) setView(next);
      } catch {
        if (requestRef.current === requestId) reset("Something went wrong checking that code. Please try again.");
      }
    },
    [reset],
  );

  // An approved visitor the guard hasn't yet let in, refused or logged out.
  const awaitingDecision = (view.kind === "entry" || view.kind === "exit") && view.result.status === "valid";
  const locked = view.kind === "checking" || awaitingDecision || callFormOpen;

  function pressDigit(digit: string) {
    if (locked) return;
    // After a refusal (or from the camera, or the call list) the next digit
    // is the start of the next code - no need to clear anything first.
    const next = ((view.kind === "idle" ? code : "") + digit).slice(0, 6);
    setCode(next);
    if (next.length === 6) submitCode(next, direction);
    else if (view.kind !== "idle" || view.error) setView({ kind: "idle" });
  }

  function backspace() {
    if (locked) return;
    if (view.kind === "idle") setCode(code.slice(0, -1));
    else reset();
  }

  function changeDirection(next: Direction) {
    if (locked || next === direction) return;
    setDirection(next);
    reset();
  }

  function openView(kind: "scanning" | "call") {
    if (locked) return;
    if (view.kind === kind) {
      reset();
      return;
    }
    requestRef.current++;
    setCode("");
    setView({ kind });
  }

  // Stable identity: QrScanner restarts the camera whenever this prop
  // changes, so it can't be a plain function re-created on every render.
  const handleScan = useCallback(
    (text: string) => {
      const digitsOnly = text.replace(/\D/g, "");
      if (digitsOnly.length === 6) {
        setCode(digitsOnly);
        submitCode(digitsOnly, direction);
      } else {
        reset("That QR code did not contain a 6-digit code.");
      }
    },
    [direction, reset, submitCode],
  );

  function finish(ok: boolean, text: string) {
    requestRef.current++;
    setCode("");
    setDecisionError(null);
    setCallFormOpen(false);
    setView({ kind: "done", ok, text });
  }

  async function decideEntry(decision: "allow" | "deny") {
    if (view.kind !== "entry" || view.result.status !== "valid" || submitting) return;
    const { pass } = view.result;
    setSubmitting(decision);
    setDecisionError(null);
    try {
      const res = await confirmEntry(pass.id, decision);
      if (res.ok) finish(decision === "allow", decision === "allow" ? `${pass.visitor_name} is in` : `${pass.visitor_name} was turned away`);
      else setDecisionError(res.message);
    } catch {
      setDecisionError("Something went wrong logging that entry. Please try again.");
    }
    setSubmitting(null);
  }

  async function decideExit() {
    if (view.kind !== "exit" || view.result.status !== "valid" || submitting) return;
    const { visit } = view.result;
    setSubmitting("allow");
    setDecisionError(null);
    try {
      const res = await confirmExit(
        visit.kind === "arrival"
          ? { kind: "arrival", entryLogId: visit.entryLogId }
          : { kind: "standing_pass", exitPassId: visit.exitPassId },
      );
      if (res.ok) finish(true, `${visit.visitorName} has left`);
      else setDecisionError(res.message);
    } catch {
      setDecisionError("Something went wrong logging that exit. Please try again.");
    }
    setSubmitting(null);
  }

  useEffect(() => {
    if (view.kind !== "done") return;
    const id = setTimeout(() => reset(), DONE_VISIBLE_MS);
    return () => clearTimeout(id);
  }, [view, reset]);

  // On a phone the answer replaces the keypad, which may be scrolled down.
  useEffect(() => {
    if (view.kind !== "idle" && view.kind !== "checking") window.scrollTo({ top: 0 });
  }, [view.kind]);

  const resting = view.kind === "idle" || view.kind === "checking";

  const errorNote = decisionError ? (
    <p role="alert" className="mt-6 rounded-[20px] bg-white px-5 py-4 text-base font-medium text-danger">
      {decisionError}
    </p>
  ) : null;

  function refused(headline: string, detail: string | null, canCall: boolean) {
    return (
      <GatePanel tone="stop">
        <div role="alert">
          <AnswerBadge tone="stop">{direction === "in" ? "Do not let in" : "Not confirmed"}</AnswerBadge>
          <AnswerHeadline>{headline}</AnswerHeadline>
          {detail ? <p className="mt-5 max-w-[34rem] text-lg leading-snug text-pretty split:text-xl">{detail}</p> : null}
        </div>
        <AnswerActions>
          {canCall ? (
            <Button variant="inverse" size="xl" icon={<Phone className="h-5 w-5" aria-hidden="true" />} onClick={() => openView("call")}>
              Call the resident
            </Button>
          ) : null}
          <Button variant={canCall ? "on-color" : "inverse"} size="xl" onClick={() => reset()}>
            Try again
          </Button>
        </AnswerActions>
      </GatePanel>
    );
  }

  function renderEntry(result: CheckCodeResult): ReactNode {
    if (result.status === "rate_limited") return refused(RATE_LIMITED.headline, RATE_LIMITED.advice, true);
    if (result.status === "denied") {
      const detail = [
        result.window ? `It works ${describeValidWindow(result.window)}.` : null,
        result.usedAt ? `It let someone in on ${formatHarareDateTime(result.usedAt)}.` : null,
        ENTRY_ADVICE[result.reason],
      ]
        .filter(Boolean)
        .join(" ");
      const canCall = result.reason !== "blocked" && result.reason !== "verification_unavailable";
      return refused(REASON_LABELS[result.reason], detail || null, canCall);
    }

    const { pass } = result;
    return (
      <GatePanel tone="go">
        <div role="status">
          <AnswerBadge tone="go">Let them in</AnswerBadge>
          <AnswerHeadline>{pass.visitor_name}</AnswerHeadline>
        </div>
        <dl className="mt-[clamp(1rem,3.5vh,1.75rem)] grid grid-cols-2 gap-x-5 gap-y-[clamp(0.75rem,2.5vh,1.25rem)]">
          <Fact label="Visiting">{pass.house_label}</Fact>
          {pass.resident_name ? <Fact label="Resident">{pass.resident_name}</Fact> : null}
          <Fact label="Vehicle">{pass.vehicle_plate || "None given"}</Fact>
          <Fact label="Expected">
            <span className="whitespace-nowrap">{formatTime12h(pass.arrival_time_start)} to</span>{" "}
            <span className="whitespace-nowrap">{formatTime12h(pass.arrival_time_end)}</span>
            {pass.pass_type === "recurring" ? (
              <span className="block text-[15px] font-normal">Repeat visitor until {formatHarareDateShort(pass.valid_until)}</span>
            ) : null}
          </Fact>
        </dl>
        {errorNote}
        <AnswerActions>
          <Button
            variant="secondary"
            size="xl"
            loading={submitting === "allow"}
            loadingText="Logging..."
            disabled={submitting !== null}
            onClick={() => decideEntry("allow")}
          >
            Confirm entry
          </Button>
          <Button
            variant="on-color"
            size="xl"
            loading={submitting === "deny"}
            loadingText="Logging..."
            disabled={submitting !== null}
            onClick={() => decideEntry("deny")}
          >
            Refuse
          </Button>
        </AnswerActions>
      </GatePanel>
    );
  }

  function renderExit(result: CheckExitCodeResult): ReactNode {
    if (result.status === "rate_limited") return refused(RATE_LIMITED.headline, RATE_LIMITED.advice, false);
    if (result.status === "denied") return refused(REASON_LABELS[result.reason], EXIT_ADVICE[result.reason], false);

    const { visit } = result;
    return (
      <GatePanel tone="go">
        <div role="status">
          <AnswerBadge tone="go">Let them out</AnswerBadge>
          <AnswerHeadline>{visit.visitorName}</AnswerHeadline>
        </div>
        <dl className="mt-[clamp(1rem,3.5vh,1.75rem)] grid grid-cols-2 gap-x-5 gap-y-[clamp(0.75rem,2.5vh,1.25rem)]">
          <Fact label="Visited">{visit.houseLabel}</Fact>
          <Fact label="Vehicle">{visit.vehiclePlate || "None given"}</Fact>
          {visit.kind === "arrival" ? (
            <Fact label="Arrived">{formatHarareDateTime(visit.arrivedAt)}</Fact>
          ) : (
            <Fact label="Arrived">No arrival recorded</Fact>
          )}
        </dl>
        {errorNote}
        <AnswerActions>
          <Button
            variant="secondary"
            size="xl"
            loading={submitting !== null}
            loadingText="Logging..."
            onClick={decideExit}
          >
            Confirm exit
          </Button>
          <Button variant="on-color" size="xl" disabled={submitting !== null} onClick={() => reset()}>
            Cancel
          </Button>
        </AnswerActions>
      </GatePanel>
    );
  }

  function renderPanel(): ReactNode {
    switch (view.kind) {
      case "entry":
        return renderEntry(view.result);
      case "exit":
        return renderExit(view.result);
      case "call":
        return (
          <CallResident
            houses={houses}
            onFormOpenChange={setCallFormOpen}
            onEnterCode={() => reset()}
            onLogged={(decision, name) => finish(decision === "allow", decision === "allow" ? `${name} is in` : `${name} was turned away`)}
          />
        );
      case "scanning":
        return (
          <div className="flex flex-1 flex-col items-center justify-center p-6">
            <QrScanner onScan={handleScan} onClose={() => reset()} />
          </div>
        );
      case "done":
        return (
          <div role="status" className="flex flex-1 flex-col items-center justify-center gap-6 bg-navy p-6 text-center text-white">
            <span
              className={`flex h-24 w-24 animate-[pop-in_280ms_cubic-bezier(.2,.8,.2,1)] items-center justify-center rounded-full motion-reduce:animate-none ${
                view.ok ? "bg-accent text-navy" : "bg-danger text-white"
              }`}
            >
              {view.ok ? (
                <Check className="h-12 w-12" strokeWidth={3} aria-hidden="true" />
              ) : (
                <X className="h-12 w-12" strokeWidth={3} aria-hidden="true" />
              )}
            </span>
            <p className="max-w-full text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-tight tracking-[-0.03em] text-balance break-words">
              {view.text}
            </p>
            <Button variant="inverse" size="xl" fullWidth={false} className="min-w-52" onClick={() => reset()}>
              Next visitor
            </Button>
          </div>
        );
      default:
        return (
          <div className="px-6 py-5 split:px-9 split:pt-8">
            <h1 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] split:text-[clamp(2rem,4vw,2.9rem)]">
              {view.kind === "checking" ? "Checking..." : direction === "in" ? "Ask for the code" : "Ask for the exit code"}
            </h1>
            <p className="mt-1.5 text-base text-navy/65 split:mt-2.5 split:text-lg [@media(max-height:700px)_and_(orientation:portrait)]:hidden">
              {direction === "in"
                ? "Six digits, or scan the QR on their phone."
                : "Six digits. The resident can send one from their phone."}
            </p>
            {view.kind === "idle" && view.error ? (
              <p role="alert" className="mt-4 rounded-[20px] bg-danger/10 px-5 py-4 text-base font-medium text-danger">
                {view.error}
              </p>
            ) : null}
          </div>
        );
    }
  }

  return (
    <div
      className={`grid flex-1 gap-3 split:grid-cols-[minmax(0,1fr)_minmax(20rem,37%)] split:gap-x-4 split:gap-y-0 ${
        resting ? "grid-rows-[auto_1fr_auto] split:grid-rows-[1fr_auto]" : "grid-rows-1"
      }`}
    >
      <section
        aria-label="Answer"
        className={`flex min-w-0 flex-col overflow-hidden rounded-[32px] bg-white ${resting ? "split:rounded-b-none" : ""}`}
      >
        {renderPanel()}
      </section>

      <CodePad
        direction={direction}
        code={code}
        locked={locked}
        checking={view.kind === "checking"}
        className={resting ? "split:row-span-2" : "hidden split:flex"}
        onDirection={changeDirection}
        onDigit={pressDigit}
        onBackspace={backspace}
        onScan={() => openView("scanning")}
        onCallResident={() => openView("call")}
      />

      {resting ? (
        <section className="min-w-0 rounded-[32px] bg-white px-6 pt-5 pb-3 split:rounded-t-none split:px-9 split:pb-5">
          <LastChecks entries={lastChecks} />
        </section>
      ) : null}
    </div>
  );
}
