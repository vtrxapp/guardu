"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { initials } from "@/lib/visitors";

export function AvatarUploadForm({
  name,
  note,
  avatarUrl,
  uploadAction,
  removeAction,
}: {
  name: string;
  note: string;
  avatarUrl: string | null;
  uploadAction: (formData: FormData) => void;
  removeAction: () => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  function openPicker(capture: boolean) {
    const input = fileInputRef.current;
    if (!input) return;
    if (capture) {
      input.setAttribute("capture", "user");
    } else {
      input.removeAttribute("capture");
    }
    setMenuOpen(false);
    input.click();
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    formRef.current?.requestSubmit();
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar
          src={preview ?? avatarUrl}
          size={80}
          className="!bg-solid text-2xl font-semibold text-white"
          fallback={<span aria-hidden="true">{initials(name)}</span>}
        />
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Change profile photo"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="absolute -right-2 -bottom-2 flex h-11 w-11 items-center justify-center rounded-full border-4 border-card bg-accent text-ink transition-transform duration-100 active:scale-95"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
        </button>

        {menuOpen ? (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div
              role="menu"
              className="absolute top-full left-0 z-50 mt-4 w-48 origin-top-left animate-[pop-in_0.15s_ease-out] overflow-hidden rounded-[20px] bg-card p-1.5 shadow-[0_12px_40px_rgb(16_19_15/0.2)] motion-reduce:animate-none"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => openPicker(true)}
                className="flex h-11 w-full items-center rounded-[14px] px-3 text-[15px] font-medium hover:bg-well"
              >
                Take photo
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => openPicker(false)}
                className="flex h-11 w-full items-center rounded-[14px] px-3 text-[15px] font-medium hover:bg-well"
              >
                Choose photo
              </button>
              {avatarUrl ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteOpen(true);
                  }}
                  className="flex h-11 w-full items-center rounded-[14px] px-3 text-[15px] font-medium text-danger hover:bg-danger/5"
                >
                  Delete photo
                </button>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xl leading-tight font-semibold">{name}</p>
        <p className="mt-0.5 text-[15px] text-navy/65">{note}</p>
      </div>

      <form ref={formRef} action={uploadAction}>
        <input
          ref={fileInputRef}
          type="file"
          name="avatar"
          accept="image/*"
          onChange={handleChange}
          className="hidden"
        />
      </form>

      <ConfirmDialog
        hideTrigger
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        triggerLabel="Delete photo"
        title="Delete your profile photo?"
        description="You can always upload a new one later."
        confirmLabel="Delete"
        confirmVariant="danger"
        onConfirm={removeAction}
      />
    </div>
  );
}
