"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, Clock } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/components/toast-provider";
import { cancelPass, updateArrivalWindow } from "../../actions";

// Changing or calling off a pass that can still be used.
export function PassControls({
  passId,
  visitorName,
  start: savedStart,
  end: savedEnd,
  leaving,
}: {
  passId: string;
  visitorName: string;
  start: string;
  end: string;
  leaving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(savedStart);
  const [end, setEnd] = useState(savedEnd);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  function open() {
    setStart(savedStart);
    setEnd(savedEnd);
    setError(null);
    setEditing(true);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateArrivalWindow(passId, { arrivalStart: start, arrivalEnd: end });
      if (!res.ok) {
        setError(res.message ?? "Something went wrong.");
        return;
      }
      showToast("success", "Time changed");
      router.refresh();
      setEditing(false);
    });
  }

  if (editing) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-3 rounded-[28px] bg-white p-4">
        <h2 className="px-1 text-[17px] font-semibold">Change the time</h2>
        {error ? (
          <p role="alert" className="px-1 text-base font-medium text-danger">
            {error}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["From", start, setStart],
              ["Until", end, setEnd],
            ] as const
          ).map(([label, value, set]) => (
            <label
              key={label}
              className="flex min-h-16 min-w-0 flex-col justify-center rounded-[20px] bg-bg px-4 py-2 focus-within:ring-2 focus-within:ring-navy"
            >
              <span className="text-[13px] leading-tight text-navy/65">{label}</span>
              <input
                type="time"
                required
                value={value}
                onChange={(e) => set(e.target.value)}
                className="w-full min-w-0 bg-transparent text-[17px] font-medium outline-none"
              />
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="!rounded-full" disabled={pending} onClick={() => setEditing(false)}>
            Not now
          </Button>
          <Button type="submit" variant="secondary" className="!rounded-full" loading={pending} loadingText="Saving...">
            Save time
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={open}
        className="flex h-12 items-center justify-center gap-2 rounded-full text-base font-semibold transition-transform duration-100 active:scale-[0.98]"
      >
        <Clock className="h-5 w-5" aria-hidden="true" />
        Change time
      </button>
      <ConfirmDialog
        triggerLabel={leaving ? "Cancel code" : "Cancel pass"}
        triggerIcon={<Ban className="h-5 w-5" aria-hidden="true" />}
        triggerClassName="flex h-12 items-center justify-center gap-2 rounded-full text-base font-semibold transition-transform duration-100 active:scale-[0.98]"
        title={leaving ? "Cancel this exit code?" : "Cancel this pass?"}
        description={`${visitorName} will no longer be able to use this code to ${leaving ? "leave" : "enter"}.`}
        confirmLabel={leaving ? "Cancel code" : "Cancel pass"}
        cancelLabel="Keep it"
        onConfirm={() => cancelPass(passId)}
      />
    </div>
  );
}
