// Exercises updateGuard's locking and recovery against the real database,
// signed in as a real manager, so the compare-and-swap writes and the Row
// Level Security rules behind them are the genuine thing. Only Supabase Auth
// is replaced, with a stub each test controls, because its failure modes (a
// lost response, a slow call) can't be produced on demand.
//
// What this does NOT prove: how the real Auth service behaves, a failed
// marker write, or two Auth calls genuinely in flight at once.
//
// Uses the disposable "Concurrency Fixture Guard" from supabase/seed.sql.
import { config } from "dotenv";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { AuthApiError, AuthRetryableFetchError, createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { createAdminClient } from "@/lib/supabase/admin";
import { updateGuardForManager, type UpdateGuardInput } from "@/lib/update-guard";

config({ path: ".env.local" });

const DEMO_PASSWORD = "GuarduDemo#1";
const MANAGER = { estate_id: "99999999-1111-1111-1111-111111111111" };
const GUARD_ID = "97777777-1111-1111-1111-111111111111";
const ORIGINAL = {
  full_name: "Concurrency Fixture Guard",
  email: "concurrency-fixture@isolation-test.test",
  phone: "+263770000001",
};
const NEW_EMAIL = "concurrency-fixture-new@isolation-test.test";
const EDIT: UpdateGuardInput = { fullName: "Edited Name", email: NEW_EMAIL, phone: "+263770000002" };

let supabase: SupabaseClient;

type AuthUser = { email: string; app_metadata: Record<string, unknown> };

function fakeAuth(options: { user?: AuthUser; onUpdate?: () => Promise<{ error: Error | null }> } = {}) {
  const getUserById = vi.fn(async () => ({ data: { user: options.user ?? null }, error: null }));
  const updateUserById = vi.fn(
    async (id: string, attributes: { email?: string; email_confirm?: boolean; app_metadata?: object }) => {
      void id;
      void attributes;
      return options.onUpdate ? options.onUpdate() : { error: null };
    },
  );
  const create = (() => ({ auth: { admin: { getUserById, updateUserById } } })) as unknown as typeof createAdminClient;
  return { create, getUserById, updateUserById };
}

async function readGuard() {
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, email, phone, email_change_locked_at, email_sync_broken, email_sync_auth_token")
    .eq("id", GUARD_ID)
    .single();
  if (error) throw error;
  return data;
}

async function setGuard(values: Record<string, unknown>) {
  const { data, error } = await supabase.from("profiles").update(values).eq("id", GUARD_ID).select("id");
  if (error) throw error;
  // Zero rows is how RLS says no; without this a missing fixture would make
  // every test below fail in a confusing way instead of an obvious one.
  if (data.length !== 1) throw new Error("Fixture guard not found - has supabase/seed.sql been applied?");
}

const CLEAN = { email_change_locked_at: null, email_sync_broken: false, email_sync_auth_token: null };
const resetGuard = () => setGuard({ ...ORIGINAL, ...CLEAN });

const edit = (auth: ReturnType<typeof fakeAuth>, input: UpdateGuardInput = EDIT) =>
  updateGuardForManager(MANAGER, supabase as never, auth.create, GUARD_ID, input);

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

beforeAll(async () => {
  supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { error } = await supabase.auth.signInWithPassword({
    email: "outsider@isolation-test.test",
    password: DEMO_PASSWORD,
  });
  if (error) throw error;
  await resetGuard();
});

afterEach(resetGuard);

describe("updateGuardForManager", { timeout: 20_000 }, () => {
  test("an edit that keeps the email saves without touching Auth", async () => {
    const auth = fakeAuth();
    const result = await edit(auth, { ...EDIT, email: ORIGINAL.email });

    expect(result).toEqual({ ok: true });
    expect(auth.updateUserById).not.toHaveBeenCalled();
    expect(await readGuard()).toMatchObject({ full_name: "Edited Name", phone: "+263770000002", ...CLEAN });
  });

  test("an email change updates Auth once, stamped, and releases the lock", async () => {
    const auth = fakeAuth();
    expect(await edit(auth)).toEqual({ ok: true });

    expect(auth.updateUserById).toHaveBeenCalledExactlyOnceWith(GUARD_ID, {
      email: NEW_EMAIL,
      email_confirm: true,
      app_metadata: { email_sync_token: expect.any(String) },
    });
    // Any other Auth round trip here would sit between the ownership check
    // and the update, widening the window that check exists to narrow.
    expect(auth.getUserById).not.toHaveBeenCalled();
    expect(await readGuard()).toMatchObject({
      full_name: "Edited Name",
      email: NEW_EMAIL,
      phone: "+263770000002",
      ...CLEAN,
    });
  });

  test("a second edit is turned away while the first is still saving", async () => {
    const second = fakeAuth();
    let secondResult: Awaited<ReturnType<typeof edit>> | undefined;
    const first = fakeAuth({
      onUpdate: async () => {
        secondResult = await edit(second, { ...EDIT, email: "someone-else@isolation-test.test" });
        return { error: null };
      },
    });

    expect(await edit(first)).toEqual({ ok: true });
    expect(secondResult).toMatchObject({ ok: false });
    expect(second.updateUserById).not.toHaveBeenCalled();
    expect(await readGuard()).toMatchObject({ email: NEW_EMAIL, ...CLEAN });
  });

  test("a definite rejection from Auth puts every field back", async () => {
    const auth = fakeAuth({
      onUpdate: async () => ({ error: new AuthApiError("Email address already registered", 422, "email_exists") }),
    });

    expect(await edit(auth)).toEqual({ ok: false, fieldErrors: { email: "That email is already in use." } });
    expect(await readGuard()).toMatchObject({ ...ORIGINAL, ...CLEAN });
  });

  test.each([
    ["a lost response", new AuthRetryableFetchError("fetch failed", 0)],
    ["a 5xx reported as an API error", new AuthApiError("Insufficient storage", 507, undefined)],
  ])("%s keeps only the new email, flagged for checking", async (_name, error) => {
    const auth = fakeAuth({ onUpdate: async () => ({ error }) });

    expect(await edit(auth)).toMatchObject({ ok: false });
    const row = await readGuard();
    expect(row).toMatchObject({ ...ORIGINAL, email: NEW_EMAIL, email_sync_broken: true });
    expect(row.email_change_locked_at).not.toBeNull();
    expect(row.email_sync_auth_token).not.toBeNull();
  });

  test("a flagged guard recovers once Auth proves that same attempt landed", async () => {
    const attempt = fakeAuth({ onUpdate: async () => ({ error: new AuthRetryableFetchError("fetch failed", 0) }) });
    await edit(attempt);
    // The stamp that really was sent to Auth, not one read back from the
    // database, so this fails if the two ever stop matching exactly.
    const stamped = attempt.updateUserById.mock.calls[0][1].app_metadata as Record<string, unknown>;
    await setGuard({ email_change_locked_at: minutesAgo(4) });

    const landed = fakeAuth({ user: { email: NEW_EMAIL, app_metadata: stamped } });
    expect(await edit(landed)).toMatchObject({ ok: false, message: expect.stringContaining("cleared up now") });
    expect(await readGuard()).toMatchObject({ email: NEW_EMAIL, ...CLEAN });

    expect(await edit(fakeAuth(), { ...EDIT, fullName: "Edited Again" })).toEqual({ ok: true });
  });

  // Runs a real save of all three fields whose profile write lands while its
  // reply, and both checks after it, are lost - so Auth is never called -
  // and then lets enough time pass for it to count as abandoned.
  async function abandon() {
    const lost = { data: null, error: { message: "fetch failed" } };
    const from = supabase.from.bind(supabase);
    let cutOff = false;
    const spy = vi.spyOn(supabase, "from").mockImplementation(((table: string) => {
      const builder = from(table);
      if (cutOff) return { select: () => ({ eq: () => ({ maybeSingle: async () => lost }) }) };
      const update = builder.update.bind(builder);
      builder.update = ((values: Record<string, unknown>) => {
        const query = update(values);
        if (!values.email) return query;
        cutOff = true;
        const select = query.select.bind(query);
        query.select = ((columns: string) => select(columns).then(() => lost)) as never;
        return query;
      }) as never;
      return builder;
    }) as never);
    const auth = fakeAuth();
    try {
      expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("Could not save") });
    } finally {
      spy.mockRestore();
    }
    expect(auth.updateUserById).not.toHaveBeenCalled();
    expect(await readGuard()).toMatchObject({ email: NEW_EMAIL, email_sync_broken: true });
    await setGuard({ email_change_locked_at: minutesAgo(4) });
  }

  // Makes every write that only releases the lock fail, and nothing else.
  function failReleases() {
    const from = supabase.from.bind(supabase);
    return vi.spyOn(supabase, "from").mockImplementation(((table: string) => {
      const builder = from(table);
      const update = builder.update.bind(builder);
      builder.update = ((values: Record<string, unknown>) =>
        values.email_change_locked_at === null && !("email" in values)
          ? from("no_such_table").update(values)
          : update(values)) as never;
      return builder;
    }) as never);
  }

  test("a save abandoned before Auth was called is finished on the next try", async () => {
    await abandon();
    const auth = fakeAuth({ user: { email: ORIGINAL.email, app_metadata: {} } });

    expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("cleared up now") });
    expect(auth.updateUserById).toHaveBeenCalledExactlyOnceWith(GUARD_ID, {
      email: NEW_EMAIL,
      email_confirm: true,
      app_metadata: { email_sync_token: expect.any(String) },
    });
    expect(await readGuard()).toMatchObject({ email: NEW_EMAIL, ...CLEAN });
  });

  test("an abandoned save that Auth turns down leaves every field as it was", async () => {
    await abandon();
    const auth = fakeAuth({
      user: { email: ORIGINAL.email, app_metadata: {} },
      onUpdate: async () => ({ error: new AuthApiError("Email address already registered", 422, "email_exists") }),
    });

    expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("earlier email") });
    expect(await readGuard()).toMatchObject({ ...ORIGINAL, ...CLEAN });
  });

  test("an abandoned save stays flagged while Auth's answer is unknown", async () => {
    await abandon();
    const auth = fakeAuth({
      user: { email: ORIGINAL.email, app_metadata: {} },
      onUpdate: async () => ({ error: new AuthRetryableFetchError("fetch failed", 0) }),
    });

    expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("wait a few minutes") });
    expect(await readGuard()).toMatchObject({ email: NEW_EMAIL, email_sync_broken: true });
  });

  test("a matching email without this attempt's stamp is not proof", async () => {
    await setGuard({
      email_change_locked_at: minutesAgo(4),
      email_sync_broken: true,
      email_sync_auth_token: minutesAgo(5),
    });
    const auth = fakeAuth({ user: { email: ORIGINAL.email, app_metadata: { email_sync_token: "another attempt" } } });

    // Not trusted as it stands: the email is sent again before the flag clears.
    expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("cleared up now") });
    expect(auth.updateUserById).toHaveBeenCalledOnce();
    expect(await readGuard()).toMatchObject({ email: ORIGINAL.email, ...CLEAN });
  });

  test("a recently flagged guard is left alone, even if Auth already matches", async () => {
    const token = minutesAgo(1);
    await setGuard({ email_change_locked_at: token, email_sync_broken: true, email_sync_auth_token: token });
    const auth = fakeAuth({ user: { email: ORIGINAL.email, app_metadata: { email_sync_token: token } } });

    expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("wait a few minutes") });
    expect((await readGuard()).email_sync_broken).toBe(true);
  });

  test("losing the lock during the Auth call is flagged, not reported as saved", async () => {
    const auth = fakeAuth({
      onUpdate: async () => {
        // Another request took over and finished while this call was out.
        await setGuard({ email: "newer-edit@isolation-test.test", ...CLEAN });
        return { error: null };
      },
    });

    expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("edited elsewhere") });
    expect(await readGuard()).toMatchObject({ email: "newer-edit@isolation-test.test", email_sync_broken: true });
  });

  test("details are put back and the guard unlocked in one step", async () => {
    // Putting the email back must not depend on a second write to unlock.
    const spy = failReleases();
    try {
      const auth = fakeAuth({ onUpdate: async () => ({ error: new AuthApiError("Not allowed", 422, undefined) }) });
      expect(await edit(auth)).toMatchObject({ ok: false });
      expect(await readGuard()).toMatchObject({ ...ORIGINAL, ...CLEAN });
    } finally {
      spy.mockRestore();
    }
  });

  test("losing touch with the database after Auth says yes is not reported as saved", async () => {
    let cutOff = false;
    const from = supabase.from.bind(supabase);
    const spy = vi.spyOn(supabase, "from").mockImplementation((table) => from(cutOff ? "no_such_table" : table));
    const attempt = fakeAuth({
      onUpdate: async () => {
        cutOff = true;
        return { error: null };
      },
    });
    try {
      expect(await edit(attempt)).toMatchObject({ ok: false, message: expect.stringContaining("may not have been") });
    } finally {
      spy.mockRestore();
    }
    expect(await readGuard()).toMatchObject({ ...ORIGINAL, email: NEW_EMAIL, email_sync_broken: true });

    // The next try finds that Auth has it, and the one after saves the rest.
    await setGuard({ email_change_locked_at: minutesAgo(4) });
    const stamped = attempt.updateUserById.mock.calls[0][1].app_metadata as Record<string, unknown>;
    const landed = fakeAuth({ user: { email: NEW_EMAIL, app_metadata: stamped } });
    expect(await edit(landed)).toMatchObject({ ok: false, message: expect.stringContaining("cleared up now") });
    expect(await edit(fakeAuth())).toEqual({ ok: true });
    expect(await readGuard()).toMatchObject({ full_name: "Edited Name", phone: "+263770000002", ...CLEAN });
  });

  test("a newer edit is flagged when an older one lands late and can't tell", async () => {
    const newer = "newer-edit@isolation-test.test";
    const late = fakeAuth({
      onUpdate: async () => {
        await setGuard({ email: newer, ...CLEAN });
        return { error: null };
      },
    });
    const spy = failReleases();
    try {
      expect(await edit(late)).toMatchObject({ ok: false, message: expect.stringContaining("may not have been") });
    } finally {
      spy.mockRestore();
    }
    expect(await readGuard()).toMatchObject({ email: newer, email_sync_broken: true });

    // Auth is left on the older email; the next try sends it the newer one.
    await setGuard({ email_change_locked_at: minutesAgo(4) });
    const stamped = late.updateUserById.mock.calls[0][1].app_metadata as Record<string, unknown>;
    const next = fakeAuth({ user: { email: NEW_EMAIL, app_metadata: stamped } });
    expect(await edit(next)).toMatchObject({ ok: false, message: expect.stringContaining("cleared up now") });
    expect(next.updateUserById).toHaveBeenCalledExactlyOnceWith(GUARD_ID, expect.objectContaining({ email: newer }));
    expect(await readGuard()).toMatchObject({ email: newer, ...CLEAN });
  });

  test("a recovery that can't confirm it finished leaves the guard flagged", async () => {
    await abandon();
    const auth = fakeAuth({
      user: { email: ORIGINAL.email, app_metadata: {} },
      onUpdate: async () => {
        await setGuard({ email: "newer-edit@isolation-test.test", ...CLEAN });
        return { error: null };
      },
    });
    const spy = failReleases();
    try {
      expect(await edit(auth)).toMatchObject({ ok: false, message: expect.stringContaining("wait a few minutes") });
    } finally {
      spy.mockRestore();
    }
    expect(await readGuard()).toMatchObject({ email: "newer-edit@isolation-test.test", email_sync_broken: true });
  });

  test("a guard from another estate can't be edited", async () => {
    const { data } = await supabase.from("profiles").select("id").eq("id", GUARD_ID);
    expect(data).toHaveLength(1);
    const auth = fakeAuth();
    const result = await updateGuardForManager(
      { estate_id: "11111111-1111-1111-1111-111111111111" },
      supabase as never,
      auth.create,
      GUARD_ID,
      EDIT,
    );

    expect(result).toEqual({ ok: false, message: "That guard could not be found." });
    expect(await readGuard()).toMatchObject({ ...ORIGINAL, ...CLEAN });
  });
});
