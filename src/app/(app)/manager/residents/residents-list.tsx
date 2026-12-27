"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SearchBox } from "@/components/search-box";
import { useToast } from "@/components/toast-provider";
import { EmptyNote } from "../page-header";
import { dangerIconButton, iconButton, matchesPerson, PersonRow, removeIcon } from "../people";
import { removeResident } from "./actions";
import type { House, Resident } from "./resident-form";

export function ResidentsList({
  residents,
  houses,
  onEdit,
}: {
  residents: Resident[];
  houses: House[];
  onEdit: (resident: Resident) => void;
}) {
  const [search, setSearch] = useState("");
  const router = useRouter();
  const { showToast } = useToast();
  const houseById = new Map(houses.map((h) => [h.id, h.label]));
  const houseOf = (r: Resident) => (r.house_id ? houseById.get(r.house_id) : undefined);
  const matching = residents.filter((r) => matchesPerson(r, search, houseOf(r)));

  async function remove(resident: Resident) {
    const res = await removeResident(resident.id);
    if (!res.ok) {
      showToast("error", res.message);
      return;
    }
    showToast("success", `${resident.full_name} removed`);
    router.refresh();
  }

  if (residents.length === 0) {
    return <EmptyNote title="No residents yet">Add someone and they can start inviting visitors straight away.</EmptyNote>;
  }

  return (
    <>
      <SearchBox
        className="mx-4 mb-4 max-w-md"
        label="Search residents"
        placeholder="Name, house, email or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {matching.length === 0 ? (
        <EmptyNote title="Nobody matches that">Try part of a name, a house, an email or a phone number.</EmptyNote>
      ) : (
        <ul>
          {matching.map((resident) => (
            <PersonRow
              key={resident.id}
              person={resident}
              note={houseOf(resident) ?? "No house"}
              actions={
                <>
                  <button type="button" onClick={() => onEdit(resident)} aria-label={`Edit ${resident.full_name}`} className={iconButton}>
                    <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                  <ConfirmDialog
                    triggerLabel={`Remove ${resident.full_name}`}
                    hideTriggerLabel
                    triggerIcon={removeIcon}
                    triggerClassName={dangerIconButton}
                    title={`Remove ${resident.full_name}?`}
                    description="This deletes their login entirely. They won't be able to sign in again, and this can't be undone."
                    confirmLabel="Remove"
                    onConfirm={() => remove(resident)}
                  />
                </>
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}
