"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/button";
import { FormError, PasswordField, SelectField, TextField } from "@/components/form-fields";
import { useToast } from "@/components/toast-provider";
import type { Person } from "../people";
import { addResident, updateResident, type AddResidentResult } from "./actions";

export type House = { id: string; label: string };
export type Resident = Person & { house_id: string | null };

const EMPTY = { fullName: "", email: "", password: "", phone: "", houseId: "" };

// Adds a resident, or edits the one it is given. Someone's email is their
// login, so once they exist only they can change it, in their own Settings.
export function ResidentForm({ resident, houses, onDone }: { resident?: Resident; houses: House[]; onDone: () => void }) {
  const [values, setValues] = useState(
    resident
      ? { ...EMPTY, fullName: resident.full_name, phone: resident.phone ?? "", houseId: resident.house_id ?? "" }
      : EMPTY,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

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

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <FormError>{formError}</FormError>
      <TextField label="Name" required autoComplete="off" {...field("fullName")} />
      <SelectField label="House" required {...field("houseId")}>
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
      {resident ? null : (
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
