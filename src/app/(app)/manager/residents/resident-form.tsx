"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star, UserMinus } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError, PasswordField, SelectField, TextField } from "@/components/form-fields";
import { useToast } from "@/components/toast-provider";
import type { House } from "@/lib/households";
import type { Person } from "../people";
import { addResident, makeMainContact, setResidentActive, updateResident, type AddResidentResult } from "./actions";

export type Resident = Person & { house_id: string | null; is_primary_contact: boolean };

const EMPTY = { fullName: "", email: "", password: "", phone: "", houseId: "" };
const quiet =
  "flex h-12 items-center gap-2 rounded-full bg-well px-5 text-base font-semibold transition-transform duration-100 active:scale-[0.98] disabled:opacity-60";

// Adds a resident, or edits the one it is given. Someone's email is their
// login, so once they exist only they can change it, in their own Settings.
export function ResidentForm({
  resident,
  houses,
  houseId = "",
  onDone,
}: {
  resident?: Resident;
  houses: House[];
  /** The house to start on when adding someone to a household. */
  houseId?: string;
  onDone: () => void;
}) {
  const [values, setValues] = useState(
    resident
      ? { ...EMPTY, fullName: resident.full_name, phone: resident.phone ?? "", houseId: resident.house_id ?? "" }
      : { ...EMPTY, houseId },
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();
  const moving = Boolean(resident?.house_id) && values.houseId !== resident?.house_id;

  const field = (name: keyof typeof EMPTY) => ({
    value: values[name],
    error: fieldErrors[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      let res: AddResidentResult;
      try {
        res = resident ? await updateResident(resident.id, values) : await addResident(values);
      } catch {
        res = { ok: false, message: "Could not save. Check your connection and try again." };
      }
      if (!res.ok) {
        setFormError(res.message ?? null);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }
      showToast("success", resident ? "Resident details updated" : `${values.fullName.trim()} added as a resident`);
      router.refresh();
      onDone();
    });
  }

  async function change(action: Promise<Awaited<ReturnType<typeof makeMainContact>>>, done: string) {
    const res = await action.catch(() => ({
      ok: false as const,
      message: "Could not save. Check your connection and try again.",
    }));
    showToast(res.ok ? "success" : "error", res.ok ? done : res.message);
    if (!res.ok) return;
    router.refresh();
    onDone();
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <FormError>{formError}</FormError>
      <TextField label="Name" required autoComplete="off" {...field("fullName")} />
      <SelectField
        label="House"
        required
        hint={moving ? "Visitors they've already invited will come to this house instead." : undefined}
        {...field("houseId")}
      >
        <option value="" disabled>
          Choose a house
        </option>
        {houses.map((house) => (
          <option key={house.id} value={house.id}>
            {house.label}
          </option>
        ))}
      </SelectField>
      <TextField label="Phone (optional)" type="tel" inputMode="tel" autoComplete="off" placeholder="077 123 4567" {...field("phone")} />
      {resident ? (
        <>
          <div>
            <p className="text-[15px] font-semibold">Email</p>
            <p className="mt-1 text-base break-words">{resident.email}</p>
            <p className="mt-1 text-sm text-navy/65">They sign in with this, and can change it in their Settings.</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 border-t border-navy/10 pt-5">
            {resident.is_primary_contact ? (
              <p className="w-full text-[15px] text-navy/65">
                Main contact for the house. To change it, open someone else who lives there.
              </p>
            ) : resident.house_id ? (
              <button
                type="button"
                className={quiet}
                disabled={pending}
                onClick={() =>
                  startTransition(() =>
                    change(makeMainContact(resident.id), `${resident.full_name} is now the main contact`),
                  )
                }
              >
                <Star className="h-[18px] w-[18px]" aria-hidden="true" />
                Make main contact
              </button>
            ) : null}
            <ConfirmDialog
              triggerLabel="Deactivate"
              triggerIcon={<UserMinus className="h-[18px] w-[18px]" aria-hidden="true" />}
              triggerClassName={`${quiet} text-alert-ink`}
              title={`Deactivate ${resident.full_name}?`}
              description="They won't be able to sign in, and passes their visitors haven't used yet will stop working. Past visits stay in the log, and you can reactivate them later."
              confirmLabel="Deactivate"
              onConfirm={() => change(setResidentActive(resident.id, false), `${resident.full_name} deactivated`)}
            />
          </div>
        </>
      ) : (
        <>
          <TextField label="Email" type="email" required autoComplete="off" hint="They sign in with this." {...field("email")} />
          <PasswordField
            label="First password"
            required
            minLength={8}
            autoComplete="new-password"
            hint="At least 8 characters. They'll be reminded to change it."
            {...field("password")}
          />
        </>
      )}
      <Button type="submit" size="lg" loading={pending} loadingText="Saving..." className="mt-auto">
        {resident ? "Save changes" : "Add resident"}
      </Button>
    </form>
  );
}
