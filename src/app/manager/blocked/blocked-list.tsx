"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError, TextField } from "@/components/form-fields";
import { SidePanel } from "@/components/side-panel";
import { useToast } from "@/components/toast-provider";
import { EmptyNote, PageHeader } from "../page-header";
import { dangerIconButton, removeIcon } from "../people";
import { addBlocked, removeBlocked } from "./actions";

export type BlockedEntry = {
  id: string;
  visitor_name: string | null;
  vehicle_plate: string | null;
  reason: string | null;
  /** e.g. "Sat 2 Jan" */
  since: string;
};

function BlockForm({ onDone }: { onDone: () => void }) {
  const [values, setValues] = useState({ visitorName: "", vehiclePlate: "", reason: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  const field = (name: keyof typeof values) => ({
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await addBlocked(values).catch(() => ({
        ok: false as const,
        message: "Could not save. Check your connection and try again.",
      }));
      if (!res.ok) {
        setError(res.message);
        return;
      }
      showToast("success", `${values.visitorName.trim() || values.vehiclePlate.trim()} blocked`);
      router.refresh();
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <p className="text-[15px] leading-relaxed text-navy/65">
        Give a name, a number plate, or both. If either one matches, the guard is told not to let them in, even with a
        code that works.
      </p>
      <FormError>{error}</FormError>
      <TextField label="Name" autoComplete="off" {...field("visitorName")} />
      <TextField label="Number plate" autoComplete="off" autoCapitalize="characters" {...field("vehiclePlate")} />
      <TextField label="Reason (optional)" autoComplete="off" hint="For your own records. The visitor is never told." {...field("reason")} />
      <Button
        type="submit"
        size="lg"
        variant="danger"
        icon={<Ban className="h-5 w-5" aria-hidden="true" />}
        loading={pending}
        loadingText="Saving..."
        className="mt-auto"
      >
        Block
      </Button>
    </form>
  );
}

export function BlockedList({ entries }: { entries: BlockedEntry[] }) {
  const [panel, setPanel] = useState({ open: false, form: 0 });
  const router = useRouter();
  const { showToast } = useToast();
  // A save can finish after its form was dismissed and another one opened, so
  // each form can only close the panel while it is still the one showing.
  const closePanel = () => setPanel((p) => (p.form === panel.form ? { ...p, open: false } : p));

  async function remove(id: string) {
    const res = await removeBlocked(id);
    if (!res.ok) {
      showToast("error", res.message);
      return;
    }
    showToast("success", "Removed from the blocked list");
    router.refresh();
  }

  return (
    <>
      <PageHeader title="Blocked list" note="People and cars the gate turns away, even with a code that works.">
        <Button
          variant="danger"
          fullWidth={false}
          icon={<Ban className="h-[18px] w-[18px]" aria-hidden="true" />}
          onClick={() => setPanel((p) => ({ open: true, form: p.form + 1 }))}
        >
          Block someone
        </Button>
      </PageHeader>

      <section className="rounded-[26px] bg-white px-2 pt-2 pb-2">
        {entries.length === 0 ? (
          <EmptyNote title="Nobody is blocked">Block a name or a number plate and the gate turns them away from the very next check.</EmptyNote>
        ) : (
          <ul>
            {entries.map((entry) => {
              const who = entry.visitor_name ?? entry.vehicle_plate ?? "this entry";
              return (
                <li key={entry.id} className="flex items-center gap-4 border-t border-navy/10 px-4 py-3.5 first:border-t-0">
                  <div className="grid min-w-0 flex-1 gap-x-6 gap-y-0.5 text-[15px] @3xl:grid-cols-[1fr_9rem_1.4fr_9rem] @3xl:items-center">
                    <p className="text-base font-semibold">{entry.visitor_name ?? "Any driver"}</p>
                    <p className={entry.vehicle_plate ? "" : "text-navy/65"}>{entry.vehicle_plate ?? "Any car"}</p>
                    <p className="text-navy/65">{entry.reason ?? "No reason given"}</p>
                    <p className="text-navy/65">Since {entry.since}</p>
                  </div>
                  <ConfirmDialog
                    triggerLabel={`Take ${who} off the blocked list`}
                    hideTriggerLabel
                    triggerIcon={removeIcon}
                    triggerClassName={dangerIconButton}
                    title={`Unblock ${who}?`}
                    description="The gate will let them in again whenever they have a code that works."
                    confirmLabel="Unblock"
                    onConfirm={() => remove(entry.id)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <SidePanel open={panel.open} onClose={closePanel} title="Block someone">
        <BlockForm key={panel.form} onDone={closePanel} />
      </SidePanel>
    </>
  );
}
