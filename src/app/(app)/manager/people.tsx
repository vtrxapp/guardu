import type { ReactNode } from "react";
import { Phone, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/visitors";

// What the residents and guards lists share, so a person looks and works
// the same in both.
export type Person = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
};

export const iconButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] duration-100 hover:bg-well active:scale-95";
export const dangerIconButton = `${iconButton} text-danger`;
export const removeIcon = <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />;

export function matchesPerson(person: Person, search: string, ...more: (string | undefined)[]): boolean {
  const needle = search.trim().toLowerCase();
  return [person.full_name, person.email, person.phone, ...more].some((text) => text?.toLowerCase().includes(needle));
}

export function PersonRow({ person, note, badge, actions }: { person: Person; note?: string; badge?: ReactNode; actions: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-navy/10 px-4 py-3">
      <Avatar
        src={person.avatar_url}
        size={44}
        className="!bg-well text-sm font-semibold"
        fallback={<span aria-hidden="true">{initials(person.full_name)}</span>}
      />
      <div className="min-w-0 flex-[1_1_9rem]">
        <p className="text-base leading-tight font-semibold">{person.full_name}</p>
        <p className="truncate text-[15px] text-navy/65">{person.email}</p>
      </div>
      {note || badge ? <div className="order-last w-full pl-14 text-[15px] @4xl:order-none @4xl:w-64 @4xl:pl-0">{badge ?? note}</div> : null}
      <div className="flex shrink-0 items-center">
        {person.phone ? (
          <a
            href={`tel:${person.phone}`}
            aria-label={`Call ${person.full_name} on ${person.phone}`}
            className="mr-1 flex h-11 items-center gap-2 rounded-full bg-well px-3 text-[15px] font-semibold transition-transform duration-100 active:scale-95 @3xl:px-4"
          >
            <Phone className="h-[17px] w-[17px]" aria-hidden="true" />
            <span className="hidden tabular-nums @3xl:inline">{person.phone}</span>
          </a>
        ) : null}
        {actions}
      </div>
    </li>
  );
}
