import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/phone";

// Shared logic for the manager's "add resident" and "add guard" features,
// since both create a real login (through the service-role admin client)
// and both need the same careful cleanup if something goes wrong partway
// through.
export type PersonRole = "resident" | "guard";

export type CreatePersonInput = {
  role: PersonRole;
  fullName: string;
  email: string;
  password: string;
  phone: string;
  houseId: string | null;
};

export type CreatePersonFieldErrors = Partial<
  Record<"fullName" | "email" | "password" | "phone" | "houseId", string>
>;

export function validateCreatePersonInput(input: CreatePersonInput): CreatePersonFieldErrors {
  const errors: CreatePersonFieldErrors = {};
  if (!input.fullName) errors.fullName = "Enter the person's name.";
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    errors.email = "Enter a valid email address.";
  }
  if (input.password.length < 8) errors.password = "Password must be at least 8 characters.";
  if (input.role === "resident" && !input.houseId) errors.houseId = "Choose a house.";
  if (input.phone && !normalizePhone(input.phone)) errors.phone = "Enter a valid phone number (10 digits, or +263 and 9 more).";
  return errors;
}

// createPerson and deletePerson throw (rather than return ok:false) only
// when the service role key itself is missing or misconfigured, since
// that is a setup problem, not something retrying will fix. Callers
// should catch that and show this friendly message instead of a crash.
export function friendlyAdminError(err: unknown): string {
  if (err instanceof Error && err.message.includes("SUPABASE_SERVICE_ROLE_KEY")) {
    return "This feature needs a Supabase service role key set up first (see the README).";
  }
  return "Something went wrong. Please try again.";
}

// The manager's own session only sees their own estate, so this can't tell
// them anything about someone who belongs to another one.
async function emailTakenMessage(email: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("email", email)
    .not("deactivated_at", "is", null)
    .maybeSingle();
  return data
    ? `${data.full_name} already has an account with that email, but it's deactivated. Reactivate it instead.`
    : "That email already has an account. Each person can only belong to one house and one estate.";
}

export type CreatePersonResult = { ok: true } | { ok: false; message: string };

export async function createPerson(estateId: string, input: CreatePersonInput): Promise<CreatePersonResult> {
  const admin = createAdminClient();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });

  if (createError || !created.user) {
    // One email can only ever belong to one account - whichever house or
    // estate it was registered to first. A second attempt with the same
    // email is rejected here rather than merging or moving the account.
    const message = createError?.message?.toLowerCase().includes("already")
      ? await emailTakenMessage(input.email)
      : (createError?.message ?? "Could not create the account.");
    return { ok: false, message };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    estate_id: estateId,
    house_id: input.role === "resident" ? input.houseId : null,
    role: input.role,
    full_name: input.fullName,
    phone: input.phone ? normalizePhone(input.phone) : null,
    email: input.email,
    must_change_password: true,
  });

  if (profileError) {
    // Roll back the orphaned login so the email is free to try again with.
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: "Could not create the person's profile. Please try again." };
  }

  return { ok: true };
}

export type PersonResult = { ok: true } | { ok: false; message: string };

// Switching someone off keeps their row, so the history still says who they
// were, but from that moment the database's own rules stop recognising them:
// they see nothing and can do nothing until a manager switches them back on.
// A trigger there also calls off their unused passes and coming shifts.
export async function setPersonActive(
  profileId: string,
  estateId: string,
  role: PersonRole,
  active: boolean,
): Promise<PersonResult> {
  const supabase = await createClient();
  const people = supabase
    .from("profiles")
    .update({ deactivated_at: active ? null : new Date().toISOString() })
    .eq("id", profileId)
    .eq("estate_id", estateId)
    .eq("role", role);
  const { data, error } = await (
    active ? people.not("deactivated_at", "is", null) : people.is("deactivated_at", null)
  ).select("id");

  if (error) {
    console.error("Could not switch a person off or on", error);
    return { ok: false, message: "Could not save that. Please try again." };
  }
  if (!data?.length) {
    return { ok: false, message: "Someone else may have just changed this. Refresh the page and look again." };
  }
  return { ok: true };
}

// Deleting is for people added by mistake. Anyone who has invited a visitor,
// or worked at the gate, is part of the history and can't be deleted.
export async function deletePerson(profileId: string, estateId: string, role: PersonRole): Promise<PersonResult> {
  // The admin client bypasses Row Level Security entirely, so this check
  // (using the manager's own, RLS-scoped session) is what actually stops a
  // manager from deleting someone outside their own estate.
  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", profileId)
    .eq("estate_id", estateId)
    .eq("role", role)
    .not("deactivated_at", "is", null)
    .maybeSingle();
  if (!target) {
    return { ok: false, message: "Could not find them. Deactivate someone before deleting them." };
  }

  const admin = createAdminClient();
  // The database itself refuses to lose passes and visits, but only says
  // "error". Shifts would go along with the person. So all are looked for here.
  const count = { count: "exact", head: true } as const;
  const history = await Promise.all([
    admin.from("shifts").select("id", count).eq("guard_id", profileId),
    admin.from("visitor_passes").select("id", count).eq("resident_id", profileId),
    admin
      .from("entry_log")
      .select("id", count)
      .or(`guard_id.eq.${target.id},approved_by.eq.${target.id},exit_confirmed_by.eq.${target.id}`),
  ]);
  if (history.some((found) => found.count)) {
    return {
      ok: false,
      message: "They're part of the visitor history, so they can't be deleted. They stay deactivated and can't sign in.",
    };
  }

  const failed = history.find((found) => found.error);
  const { error } = failed ?? (await admin.auth.admin.deleteUser(profileId));
  if (error) {
    console.error("Could not delete a person", error);
    return { ok: false, message: "Could not delete them. Please try again." };
  }
  return { ok: true };
}
