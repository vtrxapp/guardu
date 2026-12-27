"use client";

import { useEffect, useRef, type ReactNode } from "react";

const PLACES = {
  center: "m-auto w-[calc(100%-3rem)] max-w-sm rounded-[24px]",
  right: "ml-auto h-dvh max-h-none w-full max-w-md sm:rounded-l-[28px]",
  left: "mr-auto h-dvh max-h-none w-[min(18rem,85vw)] rounded-r-[28px]",
  full: "h-dvh max-h-none w-full max-w-none",
};

// Every pop-up in the app. A native modal <dialog>, so the browser keeps
// the keyboard inside it, closes it on Escape, hands focus back to
// whatever opened it, and stacks one opened from another correctly.
export function Modal({
  open,
  onClose,
  label,
  place = "center",
  locked = false,
  className = "bg-white",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  place?: keyof typeof PLACES;
  /** Ignore Escape and clicks outside, e.g. while something is being saved. */
  locked?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      data-place={place}
      // React passes a nested pop-up's close event on to this one too.
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onCancel={(e) => {
        if (locked) e.preventDefault();
      }}
      // Pointer down, not click: letting go outside after dragging to
      // select some text in a field must not throw the form away.
      onPointerDown={(e) => {
        if (!locked && e.target === e.currentTarget) onClose();
      }}
      className={`p-0 text-navy ${PLACES[place]} ${className}`}
    >
      {children}
    </dialog>
  );
}
