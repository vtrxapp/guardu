"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/button";
import { FormError, PasswordField, TextField } from "@/components/form-fields";
import { useToast } from "@/components/toast-provider";
import type { Person } from "../people";
import { addGuard, updateGuard } from "./actions";

const EMPTY = { fullName: "", email: "", password: "", phone: "" };

// Adds a guard, or edits the one it is given.
export function GuardForm({ guard, onDone }: { guard?: Person; onDone: () => void }) {
  const [values, setValues] = useState(
    guard ? { ...EMPTY, fullName: guard.full_name, email: guard.email, phone: guard.phone ?? "" } : EMPTY,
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
      let res: Awaited<ReturnType<typeof addGuard>> | Awaited<ReturnType<typeof updateGuard>>;
      try {
        res = guard ? await updateGuard(guard.id, values) : await addGuard(values);
      } catch {
        res = { ok: false, message: "Could not save. Check your connection and try again." };
      }
      if (!res.ok) {
        setFormError(res.message ?? null);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }
      showToast("success", guard ? "Guard details updated" : `${values.fullName.trim()} added as a guard`);
      router.refresh();
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <FormError>{formError}</FormError>
      <TextField label="Name" required autoComplete="off" {...field("fullName")} />
      <TextField label="Phone (optional)" type="tel" inputMode="tel" autoComplete="off" placeholder="077 123 4567" {...field("phone")} />
      <TextField label="Email" type="email" required autoComplete="off" hint="They sign in with this." {...field("email")} />
      {guard ? null : (
        <PasswordField
          label="First password"
          required
          minLength={8}
          autoComplete="new-password"
          hint="At least 8 characters. They'll be reminded to change it."
          {...field("password")}
        />
      )}
      <Button type="submit" size="lg" loading={pending} loadingText="Saving..." className="mt-auto">
        {guard ? "Save changes" : "Add guard"}
      </Button>
    </form>
  );
}
