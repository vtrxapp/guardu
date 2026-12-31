"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/phone";
import {
  createPerson,
  friendlyAdminError,
  deletePerson,
  setPersonActive,
  validateCreatePersonInput,
  type CreatePersonFieldErrors,
} from "@/lib/manager-people";

async function requireManager() {
  const { profile } = await requireProfile();
  if (profile.role !== "manager") {
    redirect("/");
  }
  return profile;
}

export type ActionResult = { ok: true } | { ok: false; message: string };

export async function addHouse(label: string): Promise<ActionResult> {
  const manager = await requireManager();
  const trimmed = label.trim();

  if (!trimmed) {
    return { ok: false, message: "Enter a house name." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("houses").insert({ estate_id: manager.estate_id, label: trimmed });

  if (error) {
    const message = error.code === "23505" ? "A house with that name already exists." : "Could not add that house.";
    return { ok: false, message };
  }

  revalidatePath("/manager/residents");
  return { ok: true };
}

export async function renameHouse(houseId: string, label: string): Promise<ActionResult> {
  const manager = await requireManager();
  const trimmed = label.trim();
  if (!trimmed) return { ok: false, message: "Enter a house name." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("houses")
    .update({ label: trimmed })
    .eq("id", houseId)
    .eq("estate_id", manager.estate_id)
    .select("id");
  if (error || !data?.length) {
    return {
      ok: false,
      message: error?.code === "23505" ? "A house with that name already exists." : "Could not save that name. Please try again.",
    };
  }

  revalidatePath("/manager/residents");
  return { ok: true };
}

export async function deleteHouse(houseId: string): Promise<ActionResult> {
  const manager = await requireManager();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("houses")
    .delete()
    .eq("id", houseId)
    .eq("estate_id", manager.estate_id)
    .select("id");

  if (error || !data?.length) {
    return {
      ok: false,
      message:
        error?.code === "23503"
          ? "This house has people or past visits on record, so it can't be removed. You can rename it instead."
          : "Could not remove that house. Please try again.",
    };
  }

  revalidatePath("/manager/residents");
  return { ok: true };
}

export type AddResidentInput = {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  houseId: string;
};

export type AddResidentResult =
  | { ok: true }
  | { ok: false; fieldErrors?: CreatePersonFieldErrors; message?: string };

export async function addResident(input: AddResidentInput): Promise<AddResidentResult> {
  const manager = await requireManager();

  const normalized = {
    role: "resident" as const,
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    phone: input.phone.trim(),
    houseId: input.houseId || null,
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

  revalidatePath("/manager/residents");
  return { ok: true };
}

export type UpdateResidentInput = { fullName: string; phone: string; houseId: string };

export async function updateResident(profileId: string, input: UpdateResidentInput): Promise<ActionResult> {
  const manager = await requireManager();

  const fullName = input.fullName.trim();
  const rawPhone = input.phone.trim();
  const houseId = input.houseId;

  if (!fullName) return { ok: false, message: "Enter the resident's name." };
  if (!houseId) return { ok: false, message: "Choose a house." };
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) return { ok: false, message: "Enter a valid phone number." };

  const supabase = await createClient();

  const { data: house } = await supabase
    .from("houses")
    .select("id")
    .eq("id", houseId)
    .eq("estate_id", manager.estate_id)
    .maybeSingle();
  if (!house) {
    return { ok: false, message: "Choose a valid house." };
  }

  const { data: updatedRows, error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, phone, house_id: houseId })
    .eq("id", profileId)
    .eq("estate_id", manager.estate_id)
    .eq("role", "resident")
    .select("id");

  // Supabase reports no error when the update matches zero rows, so an
  // empty result has to be treated as a failure too, or this would claim
  // success without actually having changed the resident's row.
  if (error || !updatedRows || updatedRows.length === 0) {
    return { ok: false, message: "Could not save changes. Please try again." };
  }

  revalidatePath("/manager/residents");
  return { ok: true };
}

export async function makeMainContact(profileId: string): Promise<ActionResult> {
  const manager = await requireManager();
  const supabase = await createClient();
  // The database takes it from whoever had it, in the same step.
  const { data, error } = await supabase
    .from("profiles")
    .update({ is_primary_contact: true })
    .eq("id", profileId)
    .eq("estate_id", manager.estate_id)
    .eq("role", "resident")
    .is("deactivated_at", null)
    .not("house_id", "is", null)
    .select("id");
  if (error || !data?.length) {
    return { ok: false, message: "Could not change the main contact. Please try again." };
  }

  revalidatePath("/manager/residents");
  return { ok: true };
}

export async function setResidentActive(profileId: string, active: boolean): Promise<ActionResult> {
  const manager = await requireManager();
  const result = await setPersonActive(profileId, manager.estate_id, "resident", active);
  if (result.ok) revalidatePath("/manager/residents");
  return result;
}

export async function deleteResident(profileId: string): Promise<ActionResult> {
  const manager = await requireManager();
  try {
    const result = await deletePerson(profileId, manager.estate_id, "resident");
    if (result.ok) revalidatePath("/manager/residents");
    return result;
  } catch (err) {
    return { ok: false, message: friendlyAdminError(err) };
  }
}
