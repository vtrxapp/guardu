// The database's own rules for visits, history and households, tried by real
// signed-in residents, guards and managers. It creates people and visits, so
// it only ever runs against a database on this computer, never the live one.
import { beforeAll, describe, expect, test } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays, harareToday } from "@/lib/time";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url) && serviceKey !== "";

const PASSWORD = "Local-Test-Only-1";
const run = crypto.randomUUID().slice(0, 8);
const today = harareToday();

let admin: SupabaseClient;
let estate: string, otherEstate: string;
let houseA: string, houseB: string, otherHouse: string;
type Person = { id: string; client: SupabaseClient };
let manager: Person, guard: Person, guard2: Person, ann: Person, ben: Person, cara: Person;

async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

async function person(name: string, role: string, estateId: string, houseId: string | null): Promise<Person> {
  const email = `${name.toLowerCase()}-${run}@local.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error) throw error;
  await must(
    admin
      .from("profiles")
      .insert({ id: data.user.id, estate_id: estateId, house_id: houseId, role, full_name: name, email })
      .select("id"),
  );
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
  const signedIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signedIn.error) throw signedIn.error;
  return { id: data.user.id, client };
}

let nextPhone = 1;
let nextCode = 100000 + Math.floor(Math.random() * 800000);
const newPass = (who: Person, house: string, extra: Record<string, unknown> = {}) => ({
  estate_id: estate,
  house_id: house,
  resident_id: who.id,
  code: String(nextCode++),
  visitor_name: "Tariro Dube",
  // A guest is known by their number, so each new pass is a new guest.
  visitor_phone: `+26377${String(nextPhone++).padStart(7, "0")}`,
  vehicle_plate: "AEF 1234",
  pass_type: "one_visit",
  valid_from: today,
  valid_until: today,
  arrival_time_start: "00:00",
  arrival_time_end: "23:59",
  ...extra,
});
const invite = async (who: Person, house: string, extra = {}) =>
  (await must(who.client.from("visitor_passes").insert(newPass(who, house, extra)).select("id").single())).id as string;
const letIn = (who: Person, passId: string, extra = {}) =>
  who.client
    .from("entry_log")
    .insert({ estate_id: estate, pass_id: passId, guard_id: who.id, result: "allowed", ...extra })
    .select("*")
    .single();

describe.skipIf(!isLocal)("visit and household rules", () => {
  beforeAll(async () => {
    admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const estates = await must(
      admin.from("estates").insert([{ name: `Rules ${run}` }, { name: `Other ${run}` }]).select("id"),
    );
    [estate, otherEstate] = estates.map((e) => e.id);
    const houses = await must(
      admin
        .from("houses")
        .insert([
          { estate_id: estate, label: "House A" },
          { estate_id: estate, label: "House B" },
          { estate_id: otherEstate, label: "House Z" },
        ])
        .select("id"),
    );
    [houseA, houseB, otherHouse] = houses.map((h) => h.id);
    manager = await person("Manager", "manager", estate, null);
    guard = await person("Guard", "guard", estate, null);
    guard2 = await person("Guardtwo", "guard", estate, null);
    ann = await person("Ann", "resident", estate, houseA);
    ben = await person("Ben", "resident", estate, houseA);
    cara = await person("Cara", "resident", estate, houseB);
  }, 30_000);

  describe("passes", () => {
    test("a resident can only invite to their own house", async () => {
      const { error } = await ann.client.from("visitor_passes").insert(newPass(ann, houseB));
      expect(error?.message).toMatch(/row-level security/);
    });

    test("the arrival time frame has to end after it starts", async () => {
      const { error } = await ann.client
        .from("visitor_passes")
        .insert(newPass(ann, houseA, { arrival_time_start: "15:00", arrival_time_end: "14:00" }));
      expect(error?.message).toMatch(/valid_time_window/);
    });

    test("a resident can reschedule an unused pass, but nothing else about it", async () => {
      const id = await invite(ann, houseA);
      const change = (values: object) => ann.client.from("visitor_passes").update(values).eq("id", id).select("id");
      expect((await change({ valid_from: addDays(today, 3), valid_until: addDays(today, 3) })).data).toHaveLength(1);
      expect((await change({ visitor_name: "Someone Else" })).error?.message).toMatch(/only cancel/);
      expect((await change({ status: "used" })).error).not.toBeNull();
    });

    test("a used or cancelled pass can't be brought back", async () => {
      const id = await invite(ann, houseA);
      await must(ann.client.from("visitor_passes").update({ status: "cancelled" }).eq("id", id).select("id"));
      for (const values of [{ status: "active" }, { valid_until: addDays(today, 9) }]) {
        const { error } = await ann.client.from("visitor_passes").update(values).eq("id", id);
        expect(error?.message).toMatch(/already been used or cancelled/);
      }
    });

    test("a one-time exit code still works once its visitor has arrived", async () => {
      const entry = await invite(ann, houseA);
      const exit = await invite(ann, houseA, { pass_kind: "exit", linked_pass_id: entry });
      await must(guard.client.from("visitor_passes").update({ status: "used" }).eq("id", entry).select("id"));
      expect(await must(guard.client.from("visitor_passes").update({ status: "used" }).eq("id", exit).select("id"))).toHaveLength(1);
    });
  });

  describe("visits", () => {
    test("arriving copies who and where, and works out when they were expected", async () => {
      const id = await invite(ann, houseA, { arrival_time_start: "14:00", arrival_time_end: "15:00" });
      const { data: visit } = await letIn(guard, id, {
        time_in: "2020-01-01T00:00:00Z",
        visitor_name: "Forged",
        expected_from: "2020-01-01T00:00:00Z",
      });
      expect(visit).toMatchObject({
        visitor_name: "Tariro Dube",
        vehicle_plate: "AEF 1234",
        house_id: houseA,
        exit_only: false,
      });
      expect(Date.parse(visit.expected_from)).toBe(Date.parse(`${today}T14:00:00+02:00`));
      expect(Date.parse(visit.expected_until)).toBe(Date.parse(`${today}T15:00:00+02:00`));
      expect(Math.abs(Date.parse(visit.time_in) - Date.now())).toBeLessThan(60_000);
    });

    test("two guards pressing at once let one visitor in, once", async () => {
      const id = await invite(ann, houseA);
      const answers = await Promise.all([letIn(guard, id), letIn(guard2, id)]);
      expect(answers.filter((a) => a.data)).toHaveLength(1);
      expect(answers.find((a) => a.error)?.error?.code).toBe("23505");
    });

    test("a repeat visitor can come back after leaving, not before", async () => {
      const id = await invite(ann, houseA, { pass_type: "recurring", recurring_days: [1, 2, 3, 4, 5, 6, 7] });
      const first = await letIn(guard, id);
      expect((await letIn(guard, id)).error?.code).toBe("23505");
      await signOut(guard, first.data.id);
      expect((await letIn(guard, id)).error).toBeNull();
    });

    const signOut = (who: Person, visitId: string, extra = {}) =>
      who.client
        .from("entry_log")
        .update({ exit_confirmed_at: new Date().toISOString(), exit_confirmed_by: who.id, ...extra })
        .eq("id", visitId)
        .is("exit_confirmed_at", null)
        .select("*");

    test("a guard can sign someone out without a code, once, and it says so", async () => {
      const { data: visit } = await letIn(guard, await invite(ann, houseA));
      const answers = await Promise.all([signOut(guard, visit.id), signOut(guard2, visit.id)]);
      const rows = answers.flatMap((a) => a.data ?? []);
      expect(rows).toHaveLength(1);
      expect(rows[0].exit_how).toBe("guard");
      const again = await guard.client.from("entry_log").update({ exit_confirmed_at: null, exit_confirmed_by: null }).eq("id", visit.id);
      expect(again.error?.message).toMatch(/finalized/);
    });

    test("a checked exit code is recorded as one", async () => {
      const { data: visit } = await letIn(guard, await invite(ann, houseA));
      await must(ann.client.from("entry_log").update({ exit_code: String(nextCode++), exit_code_generated_at: new Date().toISOString() }).eq("id", visit.id).select("id"));
      const { data } = await signOut(guard, visit.id);
      expect(data![0].exit_how).toBe("code");
    });

    const sayLeft = (who: Person, visitId: string, extra = {}) =>
      who.client.from("entry_log").update({ exit_confirmed_at: "2020-01-01T00:00:00Z", ...extra }).eq("id", visitId).select("*");

    test("a resident can say their own guest has left, once, and it is recorded as their word", async () => {
      const { data: visit } = await letIn(guard, await invite(ann, houseA));
      // Someone else's visitor is simply not there, even in the same house.
      expect((await sayLeft(ben, visit.id)).data).toEqual([]);
      const { data } = await sayLeft(ann, visit.id, { exit_confirmed_by: guard.id, exit_how: "code" });
      expect(data![0]).toMatchObject({ exit_how: "resident", exit_confirmed_by: ann.id });
      expect(Math.abs(Date.parse(data![0].exit_confirmed_at) - Date.now())).toBeLessThan(60_000);
      expect((await sayLeft(ann, visit.id)).error?.message).toMatch(/finalized/);
      expect((await signOut(guard, visit.id)).data).toEqual([]);
    });

    test("a guard can't sign someone out in the resident's name", async () => {
      const { data: visit } = await letIn(guard, await invite(ann, houseA));
      expect((await signOut(guard, visit.id, { exit_how: "resident" })).data![0].exit_how).toBe("guard");
    });

    test("a guest who is still inside can't get another code until they've left", async () => {
      const guest = { visitor_phone: "+263779990001" };
      const { data: visit } = await letIn(guard, await invite(ann, houseA, guest));
      const again = () => ann.client.from("visitor_passes").insert(newPass(ann, houseA, { ...guest, visitor_name: "T. Dube" })).select("id");
      expect((await again()).error?.message).toBe("guest_still_inside");
      // An exit code is exactly what they need, and other people aren't held up.
      await invite(ann, houseA, { ...guest, pass_kind: "exit" });
      await invite(ben, houseA, guest);
      await invite(ann, houseA);
      await sayLeft(ann, visit.id);
      expect((await again()).error).toBeNull();
    });

    test("nobody can use a neighbour's name to find out who is inside", async () => {
      const guest = { visitor_phone: "+263779990002" };
      await letIn(guard, await invite(ann, houseA, guest));
      const { error } = await cara.client.from("visitor_passes").insert(newPass(ann, houseA, guest));
      expect(error?.message).toMatch(/row-level security/);
    });

    describe("let in after the guard phoned", () => {
      const byPhone = async (who: Person, extra = {}) =>
        await must(
          guard.client
            .from("entry_log")
            .insert({
              estate_id: estate, guard_id: guard.id, house_id: houseA, approved_by: who.id, result: "allowed",
              visitor_name: "Rudo Phiri", visitor_phone: `+26378${String(nextPhone++).padStart(7, "0")}`, vehicle_plate: "AGH 9087",
              ...extra,
            })
            .select("*")
            .single(),
        );
      const makeCode = (who: Person, visitId: string) =>
        who.client
          .from("entry_log")
          .update({ exit_code: String(nextCode++), exit_code_generated_at: new Date().toISOString() })
          .eq("id", visitId)
          .select("*");

      test("the resident who said yes can make the exit code, once, and the guard can check it", async () => {
        const visit = await byPhone(ann);
        expect((await makeCode(ann, visit.id)).data).toHaveLength(1);
        expect((await makeCode(ann, visit.id)).error?.message).toMatch(/already been generated/);
        expect((await signOut(guard, visit.id)).data![0].exit_how).toBe("code");
      });

      test("or say they've already left", async () => {
        const visit = await byPhone(ann);
        expect((await sayLeft(ann, visit.id)).data![0]).toMatchObject({ exit_how: "resident", exit_confirmed_by: ann.id });
      });

      test("nobody else can, and nothing else about the visit can change", async () => {
        const visit = await byPhone(ann);
        for (const other of [ben, cara]) {
          expect((await makeCode(other, visit.id)).data).toEqual([]);
          expect((await sayLeft(other, visit.id)).data).toEqual([]);
        }
        for (const values of [{ visitor_name: "X" }, { approved_by: ben.id }, { time_in: "2020-01-01T00:00:00Z" }]) {
          expect((await ann.client.from("entry_log").update(values).eq("id", visit.id)).error).not.toBeNull();
        }
      });

      test("someone the resident said no to can't be given an exit code", async () => {
        const visit = await byPhone(ann, { result: "denied" });
        expect((await makeCode(ann, visit.id)).data).toEqual([]);
      });

      test("they can't be sent another code until they've left", async () => {
        const visit = await byPhone(ann);
        const again = () =>
          ann.client.from("visitor_passes").insert(newPass(ann, houseA, { visitor_phone: visit.visitor_phone })).select("id");
        expect((await again()).error?.message).toBe("guest_still_inside");
        await invite(ben, houseA, { visitor_phone: visit.visitor_phone });
        await sayLeft(ann, visit.id);
        expect((await again()).error).toBeNull();
      });
    });

    test("history can't be rewritten or written in another guard's name", async () => {
      const id = await invite(ann, houseA);
      expect((await letIn(guard, id, { guard_id: guard2.id })).error?.message).toMatch(/row-level security/);
      const { data: visit } = await letIn(guard, id);
      for (const values of [{ time_in: "2020-01-01T00:00:00Z" }, { visitor_name: "X" }, { house_id: houseB }, { result: "denied" }, { exit_only: true }, { expected_from: "2030-01-01T00:00:00Z" }, { exit_how: "resident" }]) {
        expect((await guard.client.from("entry_log").update(values).eq("id", visit.id)).error?.message).toMatch(/append-only|only set when/);
      }
      expect((await manager.client.from("entry_log").delete().eq("id", visit.id).select("id")).data).toEqual([]);
    });

    test("a pass, house or person with history can't be deleted, even by the server", async () => {
      const id = await invite(cara, houseB);
      await letIn(guard, id);
      expect((await admin.from("visitor_passes").delete().eq("id", id)).error?.code).toBe("23503");
      expect((await admin.from("houses").delete().eq("id", houseB)).error?.code).toBe("23503");
      expect((await admin.auth.admin.deleteUser(cara.id)).error).not.toBeNull();
    });
  });

  describe("people", () => {
    test("residents see their household and the staff, and not the blocked list", async () => {
      await must(admin.from("blocked_list").insert({ estate_id: estate, visitor_name: "Nobody" }).select("id"));
      const seen = await must(ann.client.from("profiles").select("id"));
      expect(seen.map((p) => p.id).sort()).toEqual([manager, guard, guard2, ann, ben].map((p) => p.id).sort());
      expect(await must(ann.client.from("blocked_list").select("id"))).toEqual([]);
      expect(await must(guard.client.from("blocked_list").select("id"))).toHaveLength(1);
      expect(await must(manager.client.from("profiles").select("id"))).toHaveLength(6);
    });

    test("a house from another estate can't be attached to anyone", async () => {
      const { error } = await manager.client.from("profiles").update({ house_id: otherHouse }).eq("id", ann.id);
      expect(error?.code).toBe("23503");
    });

    test("nobody can promote, move or switch themselves", async () => {
      for (const values of [{ role: "manager" }, { house_id: houseB }, { is_primary_contact: false }, { deactivated_at: new Date().toISOString() }]) {
        expect((await ann.client.from("profiles").update(values).eq("id", ann.id)).error).not.toBeNull();
      }
      const off = { deactivated_at: new Date().toISOString() };
      expect((await manager.client.from("profiles").update(off).eq("id", manager.id)).error).not.toBeNull();
      expect((await guard.client.from("profiles").update(off).eq("id", ann.id).select("id")).data).toEqual([]);
    });

    const contact = async (house: string) =>
      (await must(admin.from("profiles").select("full_name").eq("house_id", house).eq("is_primary_contact", true))).map((p) => p.full_name);

    test("every occupied house has exactly one main contact", async () => {
      expect(await contact(houseA)).toEqual(["Ann"]);
      await must(manager.client.from("profiles").update({ is_primary_contact: true }).eq("id", ben.id).select("id"));
      expect(await contact(houseA)).toEqual(["Ben"]);
      expect(await contact(houseB)).toEqual(["Cara"]);
      // Handing it over is the only way to lose it.
      expect((await manager.client.from("profiles").update({ is_primary_contact: false }).eq("id", ben.id)).error).not.toBeNull();
      expect(await contact(houseA)).toEqual(["Ben"]);
    });

    test("moving house hands over the contact, takes unused invitations along and leaves history", async () => {
      const unused = await invite(ben, houseA);
      const { data: visit } = await letIn(guard, await invite(ben, houseA));
      await must(manager.client.from("profiles").update({ house_id: houseB }).eq("id", ben.id).select("id"));
      expect(await contact(houseA)).toEqual(["Ann"]);
      expect(await contact(houseB)).toEqual(["Cara"]);
      expect((await must(admin.from("visitor_passes").select("house_id").eq("id", unused).single())).house_id).toBe(houseB);
      expect((await must(admin.from("entry_log").select("house_id").eq("id", visit.id).single())).house_id).toBe(houseA);
    });

    test("switching someone off shuts every door at once and keeps their history", async () => {
      const unused = await invite(cara, houseB);
      await must(manager.client.from("profiles").update({ deactivated_at: new Date().toISOString() }).eq("id", cara.id).select("id"));
      for (const table of ["profiles", "visitor_passes", "entry_log", "houses"]) {
        // Their existing sign-in is still valid, and still gets them nothing.
        const rows = await must(cara.client.from(table).select("id"));
        expect(rows, table).toEqual([]);
      }
      expect((await cara.client.from("visitor_passes").insert(newPass(cara, houseB))).error).not.toBeNull();
      expect((await cara.client.from("profiles").update({ full_name: "Back" }).eq("id", cara.id).select("id")).data).toEqual([]);
      expect((await must(admin.from("visitor_passes").select("status").eq("id", unused).single())).status).toBe("cancelled");
      expect(await contact(houseB)).toEqual(["Ben"]);
      expect(await must(admin.from("entry_log").select("visitor_name").eq("house_id", houseB))).not.toHaveLength(0);

      await must(manager.client.from("profiles").update({ deactivated_at: null }).eq("id", cara.id).select("id"));
      expect(await must(cara.client.from("houses").select("id"))).toHaveLength(2);
      expect(await contact(houseB)).toEqual(["Ben"]);
    });
  });
});
