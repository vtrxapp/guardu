"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/button";
import { Segmented } from "@/components/segmented";
import { SidePanel } from "@/components/side-panel";
import { PageHeader } from "../page-header";
import { HousesList } from "./houses-list";
import { ResidentForm, type House, type Resident } from "./resident-form";
import { ResidentsList } from "./residents-list";

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export function ResidentsAndHouses({ residents, houses }: { residents: Resident[]; houses: House[] }) {
  // An estate starts with its houses; there's nobody to add until then.
  const [view, setView] = useState<"residents" | "houses">(houses.length === 0 ? "houses" : "residents");
  // What the panel shows is kept while it slides shut; `form` starts each
  // visit to it afresh.
  const [panel, setPanel] = useState<{ open: boolean; form: number; resident?: Resident }>({ open: false, form: 0 });
  const openPanel = (resident?: Resident) => setPanel((p) => ({ open: true, form: p.form + 1, resident }));
  // A save can finish after its form was dismissed and another one opened, so
  // each form can only close the panel while it is still the one showing.
  const closePanel = () => setPanel((p) => (p.form === panel.form ? { ...p, open: false } : p));

  return (
    <>
      <PageHeader
        title="Residents and houses"
        note={`${plural(residents.length, "resident")} in ${plural(houses.length, "house")}`}
      >
        {houses.length > 0 ? (
          <Button fullWidth={false} icon={<UserPlus className="h-[18px] w-[18px]" aria-hidden="true" />} onClick={() => openPanel()}>
            Add resident
          </Button>
        ) : null}
      </PageHeader>

      <div className="w-full sm:w-72">
        <Segmented
          label="Show"
          size="sm"
          options={[
            { value: "residents", label: "Residents" },
            { value: "houses", label: "Houses" },
          ]}
          value={view}
          onChange={setView}
        />
      </div>

      <section className="rounded-[26px] bg-white px-2 pt-5 pb-2">
        {view === "residents" ? (
          <ResidentsList residents={residents} houses={houses} onEdit={openPanel} />
        ) : (
          <HousesList residents={residents} houses={houses} />
        )}
      </section>

      <SidePanel open={panel.open} onClose={closePanel} title={panel.resident ? "Edit resident" : "Add a resident"}>
        <ResidentForm key={panel.form} resident={panel.resident} houses={houses} onDone={closePanel} />
      </SidePanel>
    </>
  );
}
