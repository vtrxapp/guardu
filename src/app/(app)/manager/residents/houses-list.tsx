"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/components/toast-provider";
import { EmptyNote } from "../page-header";
import { dangerIconButton, removeIcon } from "../people";
import { addHouse, deleteHouse } from "./actions";
import type { House, Resident } from "./resident-form";

export function HousesList({ houses, residents }: { houses: House[]; residents: Resident[] }) {
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  const people = new Map<string, number>();
  for (const { house_id } of residents) if (house_id) people.set(house_id, (people.get(house_id) ?? 0) + 1);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const typed = label.trim();
    startTransition(async () => {
      const res = await addHouse(typed).catch(() => ({ ok: false as const, message: "Could not add that house." }));
      setError(res.ok ? null : res.message);
      if (!res.ok) return;
      setLabel("");
      showToast("success", `${typed} added`);
      router.refresh();
    });
  }

  async function remove(house: House) {
    const res = await deleteHouse(house.id);
    showToast(res.ok ? "success" : "error", res.ok ? `${house.label} removed` : res.message);
    if (res.ok) router.refresh();
  }

  return (
    <>
      <form onSubmit={add} className="px-4 pb-4">
        <div className="flex max-w-md gap-2">
          <input
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              setError(null);
            }}
            aria-label="New house"
            aria-invalid={error ? true : undefined}
            placeholder="New house, e.g. 6 Protea Road"
            required
            className="h-12 min-w-0 flex-1 rounded-full bg-bg px-4.5 text-base outline-none placeholder:text-navy/65 focus:ring-2 focus:ring-navy"
          />
          <Button
            type="submit"
            variant="secondary"
            fullWidth={false}
            loading={pending}
            loadingText="Adding..."
            icon={<Plus className="h-[18px] w-[18px]" aria-hidden="true" />}
          >
            Add
          </Button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 px-4 text-[15px] font-medium text-danger">
            {error}
          </p>
        ) : null}
      </form>

      {houses.length === 0 ? (
        <EmptyNote title="No houses yet">Add the first one above. Every resident belongs to a house.</EmptyNote>
      ) : (
        <ul className="grid gap-x-6 px-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {houses.map((house) => {
            const count = people.get(house.id) ?? 0;
            return (
              <li key={house.id} className="flex items-center gap-3 border-t border-navy/10 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-base leading-tight font-semibold">{house.label}</p>
                  <p className="text-[15px] text-navy/65">
                    {count === 0 ? "Nobody living here" : `${count} ${count === 1 ? "resident" : "residents"}`}
                  </p>
                </div>
                <ConfirmDialog
                  triggerLabel={`Remove ${house.label}`}
                  hideTriggerLabel
                  triggerIcon={removeIcon}
                  triggerClassName={dangerIconButton}
                  title={`Remove ${house.label}?`}
                  description={
                    count === 0
                      ? "It will no longer be a house visitors can come to."
                      : "People still live here. Move them to another house or remove them first."
                  }
                  confirmLabel="Remove"
                  onConfirm={() => remove(house)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
