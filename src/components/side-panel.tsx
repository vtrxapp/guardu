"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Modal } from "./modal";

// A form that slides in over the page it belongs to, so the list being
// worked on stays where it was.
export function SidePanel({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Modal open={open} onClose={onClose} label={title} place="right">
      <div className="flex min-h-full flex-col gap-6 px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-well transition-transform duration-100 active:scale-95"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </Modal>
  );
}
