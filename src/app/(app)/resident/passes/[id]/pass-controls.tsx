"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, CalendarClock } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/components/toast-provider";
import { addDays } from "@/lib/time";
import { DateTile, TimeTile } from "../../schedule-fields";
import { cancelPass, reschedulePass } from "../../actions";

// Changing or calling off a pass that can still be used.
export function PassControls({
  passId,
  visitorName,
  schedule,
  today,
  repeat,
  leaving,
}: {
  passId: string;
  visitorName: string;
  schedule: { date: string; leaveDate: string; start: string; end: string };
  today: string;
  repeat: boolean;
  leaving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(schedule);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  function open() {
    setDraft(schedule);
    setError(null);
    setEditing(true);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await reschedulePass(passId, draft);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      showToast("success", "Saved. Send them the new times.");
      router.refresh();
      setEditing(false);
    });
  }

  if (editing) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-3 rounded-[28px] bg-white p-4">
        <h2 className="px-1 text-[17px] font-semibold">Change the visit</h2>
        {error ? (
          <p role="alert" className="px-1 text-base font-medium text-danger">
            {error}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          {repeat ? null : (
            <div className="col-span-2">
              <DateTile
                tone="stone"
                label={leaving ? "Day" : "Visit day"}
                value={draft.date}
                // The leaving day keeps its distance from the day they come.
                onChange={(date) => {
                  const nights = (Date.parse(draft.leaveDate) - Date.parse(draft.date)) / 86_400_000;
                  setDraft({ ...draft, date, leaveDate: date && Number.isFinite(nights) ? addDays(date, nights) : date });
                }}
                today={today}
                min={today}
              />
            </div>
          )}
          <TimeTile
            tone="stone"
            label={leaving ? "From" : "Arriving"}
            value={draft.start}
            onChange={(start) => setDraft({ ...draft, start })}
          />
          <TimeTile
            tone="stone"
            label={leaving ? "Until" : "Leaving by"}
            value={draft.end}
            onChange={(end) => setDraft({ ...draft, end })}
          />
          {leaving && !repeat ? null : (
            <div className="col-span-2">
              <DateTile
                tone="stone"
                label={repeat ? "Last day" : "Leaving on"}
                value={draft.leaveDate}
                onChange={(leaveDate) => setDraft({ ...draft, leaveDate })}
                today={today}
                min={repeat ? today : draft.date || today}
                sameAs={repeat ? undefined : draft.date}
              />
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="!rounded-full" disabled={pending} onClick={() => setEditing(false)}>
            Not now
          </Button>
          <Button type="submit" variant="secondary" className="!rounded-full" loading={pending} loadingText="Saving...">
            Save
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
        <CalendarClock className="h-5 w-5" aria-hidden="true" />
        {repeat ? "Change" : "Change visit"}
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
