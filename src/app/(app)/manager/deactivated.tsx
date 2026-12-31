"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, RotateCcw } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/components/toast-provider";
import { dangerIconButton, PersonRow, removeIcon, type Person } from "./people";

type Result = { ok: true } | { ok: false; message: string };

// Everyone switched off, out of the way until they're wanted: bring someone
// back, or delete a person who was only added by mistake.
export function Deactivated<P extends Person>({
  people,
  note,
  reactivate,
  remove,
}: {
  people: P[];
  note?: (person: P) => string | undefined;
  reactivate: (id: string) => Promise<Result>;
  remove: (id: string) => Promise<Result>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const { showToast } = useToast();
  if (people.length === 0) return null;

  async function run(person: P, action: (id: string) => Promise<Result>, done: string) {
    setBusy(person.id);
    const res = await action(person.id).catch(() => ({
      ok: false as const,
      message: "Could not do that. Check your connection and try again.",
    }));
    setBusy(null);
    showToast(res.ok ? "success" : "error", res.ok ? `${person.full_name} ${done}` : res.message);
    router.refresh();
  }

  return (
    <section className="rounded-[26px] bg-white px-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[26px] px-4 text-left text-base font-semibold"
      >
        Deactivated ({people.length})
        <ChevronDown
          className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <ul className="pb-2">
          {people.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              note={note?.(person)}
              actions={
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    fullWidth={false}
                    loading={busy === person.id}
                    icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
                    aria-label={`Reactivate ${person.full_name}`}
                    onClick={() => run(person, reactivate, "can sign in again")}
                  >
                    Reactivate
                  </Button>
                  <ConfirmDialog
                    triggerLabel={`Delete ${person.full_name}`}
                    hideTriggerLabel
                    triggerIcon={removeIcon}
                    triggerClassName={dangerIconButton}
                    title={`Delete ${person.full_name} for good?`}
                    description="This is for someone added by mistake, and can't be undone. Anyone in the visitor history is kept."
                    confirmLabel="Delete"
                    onConfirm={() => run(person, remove, "deleted")}
                  />
                </>
              }
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
