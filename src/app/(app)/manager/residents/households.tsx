"use client";

import { useState } from "react";
import { House as HouseIcon, UserPlus } from "lucide-react";
import { Button } from "@/components/button";
import { SearchBox } from "@/components/search-box";
import { SidePanel } from "@/components/side-panel";
import {
  groupHouseholds,
  hasSize,
  HOUSE_SIZES,
  matchesResident,
  searchHousehold,
  summariseHouseholds,
  type House,
  type HouseSize,
} from "@/lib/households";
import { Deactivated } from "../deactivated";
import { EmptyNote, PageHeader } from "../page-header";
import { deleteResident, setResidentActive } from "./actions";
import { HouseForm } from "./house-form";
import { HouseholdCard, ResidentRow } from "./household-card";
import { ResidentForm, type Resident } from "./resident-form";

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

function Tile({ label, value, className = "bg-card" }: { label: string; value: number; className?: string }) {
  return (
    <div className={`flex flex-col gap-3 rounded-[26px] px-5 py-5 ${className}`}>
      <dt className="text-[15px] font-medium">{label}</dt>
      <dd className="text-[40px] leading-[0.95] font-semibold tracking-[-0.045em] tabular-nums">{value}</dd>
    </div>
  );
}

type Panel =
  | { kind: "resident"; resident?: Resident; houseId?: string }
  | { kind: "house"; house?: House; empty: boolean };

const panelTitle = (panel: Panel) =>
  panel.kind === "house"
    ? panel.house
      ? "Edit house"
      : "Add a house"
    : panel.resident
      ? "Edit resident"
      : "Add a resident";

export function Households({
  houses,
  residents,
  deactivated,
}: {
  houses: House[];
  residents: Resident[];
  deactivated: Resident[];
}) {
  const [search, setSearch] = useState("");
  const [size, setSize] = useState<HouseSize>("all");
  // Houses opened or closed by hand. Without that, a search for a person
  // opens the house they were found in.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // What the panel shows is kept while it slides shut; `form` starts each
  // visit to it afresh.
  const [panel, setPanel] = useState<{ open: boolean; form: number; show: Panel }>({
    open: false,
    form: 0,
    show: { kind: "resident" },
  });
  const openPanel = (show: Panel) => setPanel((p) => ({ open: true, form: p.form + 1, show }));
  // A save can finish after its form was dismissed and another one opened, so
  // each form can only close the panel while it is still the one showing.
  const closePanel = () => setPanel((p) => (p.form === panel.form ? { ...p, open: false } : p));

  const { households, unhoused } = groupHouseholds(houses, residents);
  const summary = summariseHouseholds(households);
  const shown = households
    .map((household) => ({ household, found: searchHousehold(household, search) }))
    .filter(({ household, found }) => found && hasSize(household, size));
  const unhousedShown = size === "all" ? unhoused.filter((r) => matchesResident(r, search)) : [];
  const houseOf = new Map(houses.map((h) => [h.id, h.label]));

  return (
    <>
      <PageHeader title="Households" note={`${plural(residents.length, "resident")} in ${plural(houses.length, "house")}`}>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            fullWidth={false}
            icon={<HouseIcon className="h-[18px] w-[18px]" aria-hidden="true" />}
            onClick={() => openPanel({ kind: "house", empty: true })}
          >
            Add house
          </Button>
          {houses.length > 0 ? (
            <Button
              fullWidth={false}
              icon={<UserPlus className="h-[18px] w-[18px]" aria-hidden="true" />}
              onClick={() => openPanel({ kind: "resident" })}
            >
              Add resident
            </Button>
          ) : null}
        </div>
      </PageHeader>

      <dl className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        <Tile label="Houses" value={summary.houses} className="bg-solid text-white" />
        <Tile label="Residents" value={residents.length} className="bg-accent text-ink" />
        <Tile label="Average per house" value={summary.average} />
        <Tile label="Empty houses" value={summary.empty} />
      </dl>

      {houses.length > 0 ? (
        <div className="flex flex-wrap gap-x-2 gap-y-3">
          <SearchBox
            tone="white"
            className="flex-[1_1_18rem]"
            label="Search houses and residents"
            placeholder="House, address or name"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setToggled({});
            }}
          />
          <div role="group" aria-label="Residents in the house" className="flex flex-wrap gap-1.5">
            {HOUSE_SIZES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={option.describes}
                aria-pressed={size === option.value}
                onClick={() => setSize(option.value)}
                className={`h-11 min-w-11 rounded-full px-3.5 text-[15px] font-semibold transition-[transform,background-color,color] duration-150 active:scale-95 ${
                  size === option.value ? "bg-chosen text-chosen-ink" : "bg-card"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {unhousedShown.length > 0 ? (
        <section className="rounded-[26px] bg-card px-5 pt-5 pb-2">
          <h2 className="text-lg font-semibold">No house yet</h2>
          <p className="mt-1 mb-3 text-[15px] text-navy/65">Edit them to choose where they live.</p>
          <ul>
            {unhousedShown.map((resident) => (
              <ResidentRow key={resident.id} resident={resident} onEdit={() => openPanel({ kind: "resident", resident })} />
            ))}
          </ul>
        </section>
      ) : null}

      {houses.length === 0 ? (
        <section className="rounded-[26px] bg-card">
          <EmptyNote title="No houses yet">Add the first one, then the people who live there.</EmptyNote>
        </section>
      ) : shown.length === 0 && unhousedShown.length === 0 ? (
        <section className="rounded-[26px] bg-card">
          <EmptyNote title="No houses match that">
            {size === "all" ? "Try part of a house number, an address or a name." : "Try another size, or choose All."}
          </EmptyNote>
        </section>
      ) : (
        <ul aria-label="Houses" className="grid items-start gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {shown.map(({ household, found }) => {
            const { house } = household;
            const open = toggled[house.id] ?? found === "resident";
            return (
              <HouseholdCard
                key={house.id}
                household={household}
                open={open}
                onToggle={() => setToggled((t) => ({ ...t, [house.id]: !open }))}
                onAdd={() => openPanel({ kind: "resident", houseId: house.id })}
                onEdit={(resident) => openPanel({ kind: "resident", resident })}
                onEditHouse={() => openPanel({ kind: "house", house, empty: household.residents.length === 0 })}
              />
            );
          })}
        </ul>
      )}

      <Deactivated
        people={deactivated}
        note={(person) => houseOf.get(person.house_id ?? "")}
        reactivate={(id) => setResidentActive(id, true)}
        remove={deleteResident}
      />

      <SidePanel open={panel.open} onClose={closePanel} title={panelTitle(panel.show)}>
        {panel.show.kind === "house" ? (
          <HouseForm key={panel.form} house={panel.show.house} empty={panel.show.empty} onDone={closePanel} />
        ) : (
          <ResidentForm
            key={panel.form}
            resident={panel.show.resident}
            houseId={panel.show.houseId}
            houses={households.map((h) => h.house)}
            onDone={closePanel}
          />
        )}
      </SidePanel>
    </>
  );
}
