"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button } from "./button";
import { Modal } from "./modal";

export function ConfirmDialog({
  triggerLabel,
  triggerIcon,
  triggerClassName,
  hideTriggerLabel = false,
  hideTrigger = false,
  open: openProp,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "danger",
  onConfirm,
}: {
  triggerLabel: string;
  triggerIcon?: ReactNode;
  triggerClassName?: string;
  hideTriggerLabel?: boolean;
  /** Skip rendering the built-in trigger button, for callers that open this dialog from their own UI via `open`/`onOpenChange`. */
  hideTrigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** For when "Cancel" would be ambiguous, e.g. next to "Cancel pass". */
  cancelLabel?: string;
  confirmVariant?: "danger" | "primary";
  onConfirm: () => void | Promise<void>;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const [pending, startTransition] = useTransition();

  function setOpen(next: boolean) {
    if (next === open) return;
    onOpenChange?.(next);
    if (openProp === undefined) setInternalOpen(next);
  }

  function handleConfirm() {
    startTransition(async () => {
      await onConfirm();
      setOpen(false);
    });
  }

  return (
    <>
      {hideTrigger ? null : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={triggerClassName}
          aria-label={hideTriggerLabel ? triggerLabel : undefined}
        >
          {triggerIcon}
          {hideTriggerLabel ? <span className="sr-only">{triggerLabel}</span> : triggerLabel}
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} label={title} locked={pending}>
        {open ? (
          <div className="p-6">
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-2 text-[15px] text-navy/70">{description}</p>
            <div className="mt-6 flex gap-3">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={pending} size="md">
                {cancelLabel}
              </Button>
              <Button variant={confirmVariant} onClick={handleConfirm} loading={pending} size="md">
                {confirmLabel}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
