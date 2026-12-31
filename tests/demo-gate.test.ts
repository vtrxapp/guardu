import { describe, expect, it } from "vitest";
import { createDemoGate, type DemoNow } from "@/lib/demo-gate";

const evening: DemoNow = { today: "2027-01-15", time: "18:20", isoDow: 5, at: "2027-01-15T16:20:00.000Z" };
const codeOf = (demo: ReturnType<typeof createDemoGate>) => demo.get().visitor!.code;

describe("the demo gate", () => {
  it("follows one visitor in and out", async () => {
    const demo = createDemoGate(() => evening);
    demo.createPass("Tariro", "afk 4821", "today");
    const entryCode = codeOf(demo);

    const arrival = await demo.checkCode(entryCode);
    if (arrival.status !== "valid") throw new Error("should be let in");
    expect(arrival.pass).toMatchObject({ visitor_name: "Tariro", vehicle_plate: "AFK 4821", house_label: "14 Acacia Drive" });
    await demo.confirmEntry(arrival.pass.id, "allow");
    expect(demo.get().notice?.title).toBe("Visitor let in");
    expect(await demo.checkCode(entryCode)).toMatchObject({ status: "denied", reason: "used", usedAt: evening.at });

    demo.createExitCode();
    const exitCode = codeOf(demo);
    expect(await demo.checkCode(exitCode)).toMatchObject({ status: "denied", reason: "not_found" });
    expect(await demo.checkExitCode(entryCode)).toMatchObject({ status: "denied", reason: "not_found" });
    const leaving = await demo.checkExitCode(exitCode);
    if (leaving.status !== "valid" || leaving.visit.kind !== "arrival") throw new Error("should be let out");
    await demo.confirmExit(leaving.visit);
    expect(await demo.checkExitCode(exitCode)).toMatchObject({ status: "denied", reason: "not_found" });

    expect(demo.get().done).toEqual(["in", "used", "out"]);
    expect(demo.get().lastChecks.at(-1)?.outcome).toBe("In at 6:20 PM, left at 6:20 PM");
  });

  it("marks the right visitor as gone when two came in at the same moment", async () => {
    const demo = createDemoGate(() => evening);
    const letIn = async (name: string) => {
      demo.createPass(name, "", "today");
      const check = await demo.checkCode(codeOf(demo));
      if (check.status !== "valid") throw new Error("should be let in");
      await demo.confirmEntry(check.pass.id, "allow");
    };
    await letIn("Tariro");
    demo.createExitCode();
    const exitCode = codeOf(demo);
    demo.newVisitor();
    await letIn("Farai");

    const leaving = await demo.checkExitCode(exitCode);
    if (leaving.status !== "valid" || leaving.visit.kind !== "arrival") throw new Error("should be let out");
    await demo.confirmExit(leaving.visit);
    const gone = demo.get().log.filter((row) => row.exit_confirmed_at);
    expect(gone.map((row) => row.pass?.visitor_name)).toEqual(["Tariro"]);
  });

  it("starts the guard's screen afresh for each new visitor, but not when one is let in", async () => {
    const demo = createDemoGate(() => evening);
    demo.createPass("Tariro", "", "today");
    const first = await demo.checkCode(codeOf(demo));
    if (first.status !== "valid") throw new Error("should be let in");
    expect(demo.get().arrivals).toBe(1);

    demo.newVisitor();
    demo.createPass("Farai", "", "today");
    expect(demo.get().arrivals).toBe(2);

    const second = await demo.checkCode(codeOf(demo));
    if (second.status !== "valid") throw new Error("should be let in");
    await demo.confirmEntry(second.pass.id, "allow");
    expect(demo.get().arrivals).toBe(2);
    demo.createExitCode();
    expect(demo.get().arrivals).toBe(3);
    demo.sendTrick("guess");
    expect(demo.get().arrivals).toBe(4);
  });

  it.each([
    ["guess", "not_found"],
    ["early", "not_yet_valid"],
    ["blocked", "blocked"],
  ] as const)("refuses the %s trick and ticks it off", async (trick, reason) => {
    const demo = createDemoGate(() => evening);
    demo.sendTrick(trick);
    expect(await demo.checkCode(codeOf(demo))).toMatchObject({ status: "denied", reason });
    expect(demo.get().done).toEqual([trick]);
  });

  it("refuses a used code from someone else", async () => {
    const demo = createDemoGate(() => evening);
    demo.sendTrick("used");
    expect(demo.get().visitor).toBeNull();

    demo.createPass("Tariro", "", "today");
    await demo.confirmEntry(demo.get().mine!, "allow");
    demo.sendTrick("used");
    expect(await demo.checkCode(codeOf(demo))).toMatchObject({ reason: "used" });
  });

  it("keeps the pass usable when the guard refuses by hand", async () => {
    const demo = createDemoGate(() => evening);
    demo.createPass("Tariro", "", "today");
    const code = codeOf(demo);
    await demo.confirmEntry(demo.get().mine!, "deny");
    expect(demo.get().notice?.title).toBe("Visitor denied");
    expect(await demo.checkCode(code)).toMatchObject({ status: "valid" });
  });

  it("makes a pass for today that works at any time of day", async () => {
    for (let hour = 0; hour < 24; hour++) {
      const demo = createDemoGate(() => ({ ...evening, time: `${String(hour).padStart(2, "0")}:59` }));
      demo.createPass("Tariro", "", "today");
      expect(await demo.checkCode(codeOf(demo))).toMatchObject({ status: "valid" });
    }
  });

  it("never hands out a code already in use", () => {
    const rolls = [0.111222, 0.111222, 0.5];
    const demo = createDemoGate(() => evening, () => rolls.shift()!);
    demo.createPass("Tariro", "", "today");
    demo.createPass("Farai", "", "today");
    expect(demo.get().passes.map((p) => p.code)).toEqual(["111222", "500000"]);
  });
});
