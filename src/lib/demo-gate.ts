// The make-believe estate behind /demo. Nothing here is saved or sent: it all
// lives in the visitor's own browser. The answers come from the same rules as
// the real gate (gate-check.ts), so the demo can't show something the app
// wouldn't do.
import type { CheckCodeResult, CheckExitCodeResult, ConfirmEntryResult } from "@/app/(app)/guard/actions";
import { evaluatePassValidity, isVisitorBlocked, type GateReason, type PassForGateCheck } from "./gate-check";
import { describeGateLogRow, type GateLogEntry, type GateLogRow } from "./gate-log";
import { addDays, harareIsoDow, harareNowTime, harareToday } from "./time";
import { arrivingNow, describePunctuality } from "./visit-times";
import { firstName, formatPassCode, visitTimes } from "./visitors";

export const DEMO_ESTATE = "Acacia Ridge";
export const DEMO_HOUSE = "14 Acacia Drive";
export const DEMO_RESIDENT = "Rudo Moyo";
const BLOCKED_NAME = "Victor Sly";
const BLOCKED = [{ visitor_name: BLOCKED_NAME, vehicle_plate: null }];
const LAST_CHECKS = 4;

export type DemoDay = "today" | "tomorrow";
export type DemoNow = { today: string; time: string; isoDow: number; at: string };
export type DemoTask = "in" | "out" | "used" | "guess" | "early" | "blocked";
export type DemoTrick = "used" | "guess" | "early" | "blocked";

export type DemoPass = PassForGateCheck & {
  id: string;
  code: string;
  visitor_name: string;
  vehicle_plate: string | null;
  exitCode: string | null;
  arrivedAt: string | null;
  /** The log row written when they came in. */
  arrivalRowId: string | null;
  leftAt: string | null;
};

export type DemoState = {
  passes: DemoPass[];
  log: GateLogRow[];
  lastChecks: GateLogEntry[];
  /** The pass on the resident's phone. */
  mine: string | null;
  /** Goes up each time someone new reaches the gate. The guard's screen starts
   *  afresh with it, so the last visitor's answer can't be given to the next. */
  arrivals: number;
  /** Whoever is standing in front of the guard. */
  visitor: { name: string; code: string; says: string; leaving: boolean } | null;
  /** The notification on the resident's phone. */
  notice: { id: number; title: string; body: string } | null;
  done: DemoTask[];
};

const EMPTY: DemoState = { passes: [], log: [], lastChecks: [], mine: null, arrivals: 0, visitor: null, notice: null, done: [] };

const TASK_FOR: Partial<Record<GateReason, DemoTask>> = {
  used: "used",
  not_found: "guess",
  not_yet_valid: "early",
  blocked: "blocked",
};

const realNow = (): DemoNow => ({
  today: harareToday(),
  time: harareNowTime(),
  isoDow: harareIsoDow(),
  at: new Date().toISOString(),
});

const dueOutOf = (pass: DemoPass) => `${pass.valid_until}T${pass.arrival_time_end}:00+02:00`;

export function createDemoGate(now: () => DemoNow = realNow, random: () => number = Math.random) {
  let state = EMPTY;
  let nextId = 1;
  const listeners = new Set<() => void>();

  const newId = () => String(nextId++);
  const find = (id: string | null) => state.passes.find((p) => p.id === id) ?? null;

  function set(change: Partial<DemoState>) {
    state = { ...state, ...change };
    if (change.visitor) state.arrivals += 1;
    if (change.log) state.lastChecks = change.log.slice(0, LAST_CHECKS).map(describeGateLogRow);
    listeners.forEach((listener) => listener());
  }

  const changePass = (id: string, change: Partial<DemoPass>) =>
    state.passes.map((p) => (p.id === id ? { ...p, ...change } : p));

  const finished = (task: DemoTask | undefined) =>
    !task || state.done.includes(task) ? state.done : [...state.done, task];

  function logRow(pass: DemoPass | null, result: "allowed" | "denied", reason: string | null, at = now().at): GateLogRow[] {
    const row: GateLogRow = {
      id: newId(),
      result,
      reason,
      time_in: at,
      exit_confirmed_at: null,
      exit_only: false,
      exit_without_code: false,
      expected_in_at: pass && `${pass.valid_from}T${pass.arrival_time_start}:00+02:00`,
      expected_out_at: pass && dueOutOf(pass),
      extended_until: null,
      visitor_name: null,
      visitor_phone: null,
      vehicle_plate: null,
      house: null,
      pass: pass && {
        pass_kind: "entry",
        visitor_name: pass.visitor_name,
        visitor_phone: null,
        vehicle_plate: pass.vehicle_plate,
        house: { label: DEMO_HOUSE },
      },
    };
    return [row, ...state.log];
  }

  // A code nobody in the demo holds.
  function freshCode(): string {
    const taken = new Set(state.passes.flatMap((p) => [p.code, p.exitCode]));
    for (;;) {
      const code = String(Math.floor(random() * 1_000_000)).padStart(6, "0");
      if (!taken.has(code)) return code;
    }
  }

  function makePass(name: string, plate: string, day: DemoDay): DemoPass {
    const { today, time } = now();
    const date = day === "today" ? today : addDays(today, 1);
    const hour = Number(time.slice(0, 2));
    const [start, end] =
      day === "tomorrow"
        ? ["10:00", "13:00"]
        : [`${time.slice(0, 2)}:00`, hour >= 21 ? "23:59" : `${String(hour + 3).padStart(2, "0")}:00`];
    return {
      id: newId(),
      code: freshCode(),
      visitor_name: name.trim(),
      vehicle_plate: plate.trim().toUpperCase() || null,
      pass_kind: "entry",
      status: "active",
      pass_type: "one_visit",
      valid_from: date,
      valid_until: date,
      arrival_time_start: start,
      arrival_time_end: end,
      recurring_days: null,
      exitCode: null,
      arrivedAt: null,
      arrivalRowId: null,
      leftAt: null,
    };
  }

  const arriving = (name: string, code: string, says: string) => ({ name, code, says, leaving: false });

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    reset: () => set(EMPTY),

    // What the resident does.
    createPass(name: string, plate: string, day: DemoDay) {
      const pass = makePass(name, plate, day);
      set({
        passes: [...state.passes, pass],
        mine: pass.id,
        notice: null,
        visitor: arriving(pass.visitor_name, pass.code, `Hi, I'm ${firstName(pass.visitor_name)}. My code is ${formatPassCode(pass.code)}.`),
      });
    },
    createExitCode() {
      const pass = find(state.mine);
      if (!pass?.arrivedAt || pass.exitCode) return;
      const exitCode = freshCode();
      set({
        passes: changePass(pass.id, { exitCode }),
        notice: null,
        visitor: {
          name: pass.visitor_name,
          code: exitCode,
          says: `I'm heading home. My exit code is ${formatPassCode(exitCode)}.`,
          leaving: true,
        },
      });
    },
    newVisitor: () => set({ mine: null, notice: null }),

    // Someone the guard should refuse.
    sendTrick(trick: DemoTrick) {
      if (trick === "guess") {
        const code = freshCode();
        set({ visitor: arriving("Stranger", code, `Um, I lost the message. Is it ${formatPassCode(code)}?`) });
        return;
      }
      if (trick === "used") {
        const used = state.passes.findLast((p) => p.arrivedAt);
        if (!used) return;
        set({ visitor: arriving("Stranger", used.code, `A friend gave me their code. It's ${formatPassCode(used.code)}.`) });
        return;
      }
      const pass = trick === "early" ? makePass("Farai", "", "tomorrow") : makePass(BLOCKED_NAME, "", "today");
      set({
        passes: [...state.passes, pass],
        visitor: arriving(
          pass.visitor_name,
          pass.code,
          trick === "early"
            ? `I'm Farai. I know it's for tomorrow, but my code is ${formatPassCode(pass.code)}.`
            : `I'm Victor. Someone gave me a code, ${formatPassCode(pass.code)}.`,
        ),
      });
    },

    // What the guard's screen asks. Same shape as the real server actions.
    async checkCode(code: string): Promise<CheckCodeResult> {
      const pass = state.passes.find((p) => p.code === code) ?? null;
      const blocked = !!pass && isVisitorBlocked(BLOCKED, pass.visitor_name, pass.vehicle_plate);
      const result = evaluatePassValidity(pass, blocked, now());

      if (!result.ok) {
        // An exit code tried at Arriving isn't found either, but it's no guess.
        const isExitCode = state.passes.some((p) => p.exitCode === code);
        set({
          log: logRow(pass, "denied", result.reason),
          done: finished(isExitCode ? undefined : TASK_FOR[result.reason]),
        });
        const showWindow = pass && (result.reason === "not_yet_valid" || result.reason === "expired");
        return {
          status: "denied",
          reason: result.reason,
          window: showWindow ? pass : undefined,
          usedAt: (result.reason === "used" && pass?.arrivedAt) || undefined,
        };
      }
      return {
        status: "valid",
        pass: {
          ...pass!,
          visitor_phone: "",
          house_label: DEMO_HOUSE,
          resident_name: DEMO_RESIDENT,
          expected: visitTimes(pass!, now().today),
          punctuality: describePunctuality(arrivingNow(pass!, now())),
        },
      };
    },

    async checkExitCode(code: string): Promise<CheckExitCodeResult> {
      const pass = state.passes.find((p) => p.exitCode === code && !p.leftAt);
      if (!pass?.arrivedAt) {
        return { status: "denied", reason: "not_found" };
      }
      return {
        status: "valid",
        visit: {
          kind: "arrival",
          entryLogId: pass.id,
          visitorName: pass.visitor_name,
          houseLabel: DEMO_HOUSE,
          vehiclePlate: pass.vehicle_plate,
          arrivedAt: pass.arrivedAt,
          dueOutAt: dueOutOf(pass),
        },
      };
    },

    async confirmEntry(passId: string, decision: "allow" | "deny"): Promise<ConfirmEntryResult> {
      const pass = find(passId);
      if (!pass) return { ok: false, message: "This pass could not be found." };
      const allowed = decision === "allow";
      const at = now().at;
      const log = logRow(pass, allowed ? "allowed" : "denied", allowed ? null : "Denied by guard", at);
      set({
        passes: allowed ? changePass(pass.id, { status: "used", arrivedAt: at, arrivalRowId: log[0].id }) : state.passes,
        log,
        done: finished(allowed ? "in" : undefined),
        visitor: null,
        notice: {
          id: nextId++,
          title: allowed ? "Visitor let in" : "Visitor denied",
          body: `${pass.visitor_name} was ${allowed ? "" : "not "}let in at the gate.`,
        },
      });
      return { ok: true };
    },

    async confirmExit(target: { kind: "arrival"; entryLogId: string } | { kind: "standing_pass"; exitPassId: string }): Promise<ConfirmEntryResult> {
      const pass = target.kind === "arrival" ? find(target.entryLogId) : null;
      if (!pass) return { ok: false, message: "This visit could not be found." };
      const at = now().at;
      set({
        passes: changePass(pass.id, { leftAt: at }),
        log: state.log.map((row) => (row.id === pass.arrivalRowId ? { ...row, exit_confirmed_at: at } : row)),
        done: finished("out"),
        visitor: null,
        notice: { id: nextId++, title: "Visitor exited", body: `${pass.visitor_name} has left the estate.` },
      });
      return { ok: true };
    },

    // Every code in the demo works once, so nobody can turn up already inside.
    async signOutWithoutCode(): Promise<ConfirmEntryResult> {
      return { ok: false, message: "This visit could not be found." };
    },
  };
}

export type DemoGate = ReturnType<typeof createDemoGate>;
