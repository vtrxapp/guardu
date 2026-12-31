"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TextField } from "@/components/form-fields";
import { useToast } from "@/components/toast-provider";
import type { House } from "@/lib/households";
import { addHouse, deleteHouse, renameHouse } from "./actions";

const offline = () => ({ ok: false as const, message: "Could not save. Check your connection and try again." });

// Adds a house, or renames or removes the one it is given.
export function HouseForm({ house, empty, onDone }: { house?: House; empty: boolean; onDone: () => void }) {
  const [label, setLabel] = useState(house?.label ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await (house ? renameHouse(house.id, label) : addHouse(label)).catch(offline);
      setError(res.ok ? null : res.message);
      if (!res.ok) return;
      showToast("success", house ? "House renamed" : `${label.trim()} added`);
      router.refresh();
      onDone();
    });
  }

  async function remove(target: House) {
    const res = await deleteHouse(target.id).catch(offline);
    showToast(res.ok ? "success" : "error", res.ok ? `${target.label} removed` : res.message);
    if (!res.ok) return;
    router.refresh();
    onDone();
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <TextField
        label="House number or address"
        required
        autoComplete="off"
        placeholder="6 Protea Road"
        value={label}
        error={error}
        onChange={(e) => {
          setLabel(e.target.value);
          setError(null);
        }}
      />
      {house && empty ? (
        <ConfirmDialog
          triggerLabel="Remove this house"
          triggerIcon={<Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />}
          triggerClassName="flex h-12 items-center gap-2 self-start rounded-full bg-well px-5 text-base font-semibold text-alert-ink transition-transform duration-100 active:scale-[0.98]"
          title={`Remove ${house.label}?`}
          description="It will no longer be a house visitors can come to."
          confirmLabel="Remove"
          onConfirm={() => remove(house)}
        />
      ) : null}
      <Button type="submit" size="lg" loading={pending} loadingText="Saving..." className="mt-auto">
        {house ? "Save name" : "Add house"}
      </Button>
    </form>
  );
}
