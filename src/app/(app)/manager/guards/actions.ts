"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  createPerson,
  friendlyAdminError,
  deletePerson,
  setPersonActive,
  validateCreatePersonInput,
  type CreatePersonFieldErrors,
} from "@/lib/manager-people";
import { updateGuardForManager, type UpdateGuardInput, type UpdateGuardResult } from "@/lib/update-guard";

async function requireManager() {
  const { profile } = await requireProfile();
  if (profile.role !== "manager") {
    redirect("/");
  }
  return profile;
}

export type ActionResult = { ok: true } | { ok: false; message: string };

export type AddGuardInput = { fullName: string; email: string; password: string; phone: string };

export type AddGuardResult =
  | { ok: true }
  | { ok: false; fieldErrors?: CreatePersonFieldErrors; message?: string };

export async function addGuard(input: AddGuardInput): Promise<AddGuardResult> {
  const manager = await requireManager();

  const normalized = {
    role: "guard" as const,
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    phone: input.phone.trim(),
    houseId: null,
  };

  const fieldErrors = validateCreatePersonInput(normalized);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  let result;
  try {
    result = await createPerson(manager.estate_id, normalized);
  } catch (err) {
    return { ok: false, message: friendlyAdminError(err) };
  }

  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  revalidatePath("/manager/guards");
  return { ok: true };
}

export type { UpdateGuardInput, UpdateGuardResult };

// requireManager() runs first, right here in the exported action - the
// thing CodeRabbit specifically did not want made optional or bypassable
// (PR #13). Everything past it - the lock, the write, the Auth call, the
// reconciliation - is extracted into updateGuardForManager so a test can
// call it directly with a real (RLS-scoped) Supabase client and a
// controlled Auth stub, bypassing only the Next.js request-scope plumbing
// (cookies() via createClient()) that a plain test has no way to provide,
// never the authorization check itself.
export async function updateGuard(profileId: string, input: UpdateGuardInput): Promise<UpdateGuardResult> {
  const manager = await requireManager();
  const supabase = await createClient();
  const result = await updateGuardForManager(manager, supabase, createAdminClient, profileId, input);
  if (result.ok) {
    revalidatePath("/manager/guards");
  }
  return result;
}

export async function setGuardActive(profileId: string, active: boolean): Promise<ActionResult> {
  const manager = await requireManager();
  const result = await setPersonActive(profileId, manager.estate_id, "guard", active);
  if (result.ok) revalidatePath("/manager/guards");
  return result;
}

export async function deleteGuard(profileId: string): Promise<ActionResult> {
  const manager = await requireManager();
  try {
    const result = await deletePerson(profileId, manager.estate_id, "guard");
    if (result.ok) revalidatePath("/manager/guards");
    return result;
  } catch (err) {
    return { ok: false, message: friendlyAdminError(err) };
  }
}
