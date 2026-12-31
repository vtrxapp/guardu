"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DateField } from "@/components/date-field";
import { FormError, SelectField, TextField } from "@/components/form-fields";
import { Segmented } from "@/components/segmented";
import { useToast } from "@/components/toast-provider";
import { DUTY_SHIFTS, DUTY_SHIFT_KEYS, shiftHours, type DutyShiftKey } from "@/lib/duty-schedule";
import { addScheduleEntry, removeScheduleEntry, updateScheduleEntry, type ActionResult } from "./actions";

export type Guard = { id: string; full_name: string };
export type ScheduleEntry = {
  id: string;
  guard_id: string;
  guard_name: string;
  duty_date: string;
  shift: DutyShiftKey;
  status: "scheduled" | "cancelled";
  note: string | null;
};

const failed = (message: string) => (): ActionResult => ({ ok: false, message });

// Puts a guard on a shift, or changes one that's already there.
export function ShiftForm({
  entry,
  start,
  guards,
  onDone,
}: {
  entry?: ScheduleEntry;
  /** Which shift was clicked, for a new one. */
  start: { date: string; shift: DutyShiftKey };
  guards: Guard[];
  onDone: () => void;
}) {
  const [guardId, setGuardId] = useState(entry?.guard_id ?? "");
  const [dutyDate, setDutyDate] = useState(entry?.duty_date ?? start.date);
  const [shift, setShift] = useState<DutyShiftKey>(entry?.shift ?? start.shift);
  const [status, setStatus] = useState(entry?.status ?? "scheduled");
  const [note, setNote] = useState(entry?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { showToast } = useToast();

  function finish(message: string) {
    showToast("success", message);
    router.refresh();
    onDone();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const problem = failed("Could not save. Check your connection and try again.");
      const res = entry
        ? await updateScheduleEntry(entry.id, { guardId, dutyDate, shift, status, note }).catch(problem)
        : await addScheduleEntry({ guardId, dutyDate, shift }).catch(problem);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      const name = guards.find((g) => g.id === guardId)?.full_name ?? "Guard";
      finish(entry ? "Schedule updated" : `${name} added to the schedule`);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
      <FormError>{error}</FormError>
      <SelectField label="Guard" required value={guardId} onChange={(e) => setGuardId(e.target.value)}>
        <option value="" disabled>
          Choose a guard
        </option>
        {guards.map((guard) => (
          <option key={guard.id} value={guard.id}>
            {guard.full_name}
          </option>
        ))}
      </SelectField>

      <div className="flex flex-col gap-1.5">
        <span className="text-[15px] font-semibold">Date</span>
        <DateField
          name="dutyDate"
          label="Date"
          required
          defaultValue={dutyDate}
          onValueChange={setDutyDate}
          className="h-13 !rounded-[18px] !border-transparent !bg-well px-4 text-base"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[15px] font-semibold">Shift</span>
        <div className="rounded-full bg-well [&_[role=group]]:!bg-transparent">
          <Segmented
            label="Shift"
            options={DUTY_SHIFT_KEYS.map((key) => ({ value: key, label: DUTY_SHIFTS[key].label }))}
            value={shift}
            onChange={setShift}
          />
        </div>
        <span className="text-sm text-navy/65">{shiftHours(shift)}</span>
      </div>

      {entry ? (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="text-[15px] font-semibold">Is it going ahead?</span>
            <div className="rounded-full bg-well [&_[role=group]]:!bg-transparent">
              <Segmented
                label="Is it going ahead?"
                options={[
                  { value: "scheduled", label: "Yes" },
                  { value: "cancelled", label: "Cancelled" },
                ]}
                value={status}
                onChange={setStatus}
              />
            </div>
            {status === "cancelled" ? (
              <span className="text-sm text-navy/65">It stays on the schedule, crossed out, as a record.</span>
            ) : null}
          </div>
          <TextField
            label="Note (optional)"
            autoComplete="off"
            placeholder="e.g. swapped with Peter"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </>
      ) : null}

      <div className="mt-auto flex flex-col gap-2">
        <Button type="submit" size="lg" loading={pending} loadingText="Saving...">
          {entry ? "Save changes" : "Add to schedule"}
        </Button>
        {entry ? (
          <ConfirmDialog
            triggerLabel="Remove from schedule"
            triggerIcon={<Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />}
            triggerClassName="flex h-12 items-center justify-center gap-2 rounded-full text-base font-semibold text-danger hover:bg-danger/5"
            title="Remove this shift?"
            description={`This takes ${entry.guard_name}'s ${DUTY_SHIFTS[entry.shift].label.toLowerCase()} shift off the schedule with no record kept. To keep a record, mark it as cancelled instead.`}
            confirmLabel="Remove"
            onConfirm={async () => {
              const res = await removeScheduleEntry(entry.id).catch(
                failed("Could not remove that shift. Please try again."),
              );
              if (res.ok) finish("Shift removed");
              else setError(res.message);
            }}
          />
        ) : null}
      </div>
    </form>
  );
}
