"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateContactInfo } from "./actions";
import { Button } from "@/components/button";
import { FormError, TextField } from "@/components/form-fields";
import { useToast } from "@/components/toast-provider";

export function ContactDetailsForm({ email: initialEmail, phone: initialPhone }: { email: string; phone: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateContactInfo({ email, phone });
      if (!res.ok) {
        setFormError(res.message ?? null);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }
      setFormError(null);
      setFieldErrors({});
      showToast("success", "Contact details updated");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FormError>{formError}</FormError>
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        required
        hint="You sign in with this."
        value={email}
        error={fieldErrors.email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <TextField
        label="Phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="077 123 4567"
        value={phone}
        error={fieldErrors.phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <Button type="submit" loading={pending} loadingText="Saving...">
        Save contact details
      </Button>
    </form>
  );
}
