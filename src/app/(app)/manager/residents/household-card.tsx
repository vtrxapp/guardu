"use client";

import { Pencil, Phone, Plus, User } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { Household } from "@/lib/households";
import { initials } from "@/lib/visitors";
import { iconButton } from "../people";
import type { Resident } from "./resident-form";

const ICONS = 6;
const pill =
  "flex h-11 items-center justify-center gap-1.5 rounded-full bg-well px-4.5 text-[15px] font-semibold transition-transform duration-100 active:scale-95";

export function ResidentRow({ resident, onEdit }: { resident: Resident; onEdit: () => void }) {
  return (
    <li className="flex items-center gap-3 border-t border-navy/10 py-3">
      <Avatar
        src={resident.avatar_url}
        size={40}
        className="!bg-well text-sm font-semibold"
        fallback={<span aria-hidden="true">{initials(resident.full_name)}</span>}
      />
      <div className="min-w-0 flex-1">
        <p className="text-base leading-tight font-semibold break-words">{resident.full_name}</p>
        <p className="truncate text-[15px] text-navy/65">{resident.phone ?? resident.email}</p>
        {resident.is_primary_contact ? (
          <p className="mt-1.5 inline-flex min-h-7 items-center rounded-full bg-inside px-3 text-sm font-semibold text-inside-ink">
            Main contact
          </p>
        ) : null}
      </div>
      <div className="-mr-2 flex shrink-0">
        {resident.phone ? (
          <a href={`tel:${resident.phone}`} aria-label={`Call ${resident.full_name}`} className={iconButton}>
            <Phone className="h-[18px] w-[18px]" aria-hidden="true" />
          </a>
        ) : null}
        <button type="button" onClick={onEdit} aria-label={`Edit ${resident.full_name}`} className={iconButton}>
          <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

// One house: who to call, how many live there, and everyone in it on request.
export function HouseholdCard({
  household: { house, residents, mainContact },
  open,
  onToggle,
  onAdd,
  onEdit,
  onEditHouse,
}: {
  household: Household<Resident>;
  open: boolean;
  onToggle: () => void;
  onAdd: () => void;
  onEdit: (resident: Resident) => void;
  onEditHouse: () => void;
}) {
  const count = residents.length;
  const empty = count === 0;
  const listId = `residents-${house.id}`;

  return (
    <li
      className={`rounded-[26px] px-5 pt-5 pb-4 ${
        empty ? "outline-2 -outline-offset-2 outline-dashed outline-navy/30" : "bg-card"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-semibold tracking-[-0.01em] break-words">{house.label}</h2>
          <p className="mt-1 text-[15px] text-navy/65">
            {empty ? "Nobody registered here" : mainContact ? `${mainContact.full_name} is the main contact` : "No main contact"}
          </p>
        </div>
        <p className={`shrink-0 text-right ${empty ? "text-navy/65" : ""}`}>
          <strong className="block text-[40px] leading-[0.9] font-semibold tracking-[-0.045em] tabular-nums">{count}</strong>
          <span className="mt-1 block text-sm text-navy/65">{count === 1 ? "resident" : "residents"}</span>
        </p>
      </div>

      <div className="mt-3 flex items-center gap-1">
        <div className="flex min-w-0 flex-1 items-center gap-1" aria-hidden="true">
          {residents.slice(0, ICONS).map((r) => (
            <User key={r.id} className="h-[18px] w-[18px] fill-current" />
          ))}
          {count > ICONS ? <span className="pl-0.5 text-[15px] font-semibold">+{count - ICONS}</span> : null}
          {empty ? <User className="h-[18px] w-[18px] text-navy/50" strokeDasharray="3 2.5" /> : null}
        </div>
        <button type="button" onClick={onEditHouse} aria-label={`Edit ${house.label}`} className={iconButton}>
          <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        {empty ? (
          <button type="button" onClick={onAdd} className={pill} aria-label={`Add a resident to ${house.label}`}>
            Add resident
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={listId}
            aria-label={`${open ? "Hide" : "Show"} residents of ${house.label}`}
            className={pill}
          >
            {open ? "Hide" : "Show"}
          </button>
        )}
      </div>

      {open && !empty ? (
        <div id={listId} className="mt-3 animate-[banner-in_0.25s_ease-out] motion-reduce:animate-none">
          <ul>
            {residents.map((resident) => (
              <ResidentRow key={resident.id} resident={resident} onEdit={() => onEdit(resident)} />
            ))}
          </ul>
          <button type="button" onClick={onAdd} className={`${pill} mt-1 mb-1 w-full`} aria-label={`Add a resident to ${house.label}`}>
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            Add resident
          </button>
        </div>
      ) : null}
    </li>
  );
}
