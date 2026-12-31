"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, UserPlus } from "lucide-react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SearchBox } from "@/components/search-box";
import { SidePanel } from "@/components/side-panel";
import { useToast } from "@/components/toast-provider";
import { EmptyNote, PageHeader } from "../page-header";
import { dangerIconButton, iconButton, matchesPerson, PersonRow, removeIcon, type Person } from "../people";
import { removeGuard } from "./actions";
import { GuardForm } from "./guard-form";

export function Guards({ guards, onDutySince }: { guards: Person[]; onDutySince: Record<string, string> }) {
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<{ open: boolean; form: number; guard?: Person }>({ open: false, form: 0 });
  const router = useRouter();
  const { showToast } = useToast();
  const openPanel = (guard?: Person) => setPanel((p) => ({ open: true, form: p.form + 1, guard }));
  // A save can finish after its form was dismissed and another one opened, so
  // each form can only close the panel while it is still the one showing.
  const closePanel = () => setPanel((p) => (p.form === panel.form ? { ...p, open: false } : p));

  // Whoever is at the gate comes first; the rest stay in name order.
  const matching = guards
    .filter((g) => matchesPerson(g, search))
    .sort((a, b) => Number(b.id in onDutySince) - Number(a.id in onDutySince));
  const onDuty = guards.filter((g) => g.id in onDutySince).length;

  async function remove(guard: Person) {
    const res = await removeGuard(guard.id);
    if (!res.ok) {
      showToast("error", res.message);
      return;
    }
    showToast("success", `${guard.full_name} removed`);
    router.refresh();
  }

  return (
    <>
      <PageHeader
        title="Guards"
        note={`${guards.length} ${guards.length === 1 ? "guard" : "guards"}, ${onDuty === 0 ? "none" : onDuty} on duty now`}
      >
        <Button fullWidth={false} icon={<UserPlus className="h-[18px] w-[18px]" aria-hidden="true" />} onClick={() => openPanel()}>
          Add guard
        </Button>
      </PageHeader>

      <section className="rounded-[26px] bg-white px-2 pt-5 pb-2">
        {guards.length === 0 ? (
          <EmptyNote title="No guards yet">Add your first guard, then you can put them on the duty schedule.</EmptyNote>
        ) : (
          <>
            <SearchBox
              className="mx-4 mb-4 max-w-md"
              label="Search guards"
              placeholder="Name, email or phone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {matching.length === 0 ? (
              <EmptyNote title="Nobody matches that">Try part of a name, an email or a phone number.</EmptyNote>
            ) : (
              <ul>
                {matching.map((guard) => (
                  <PersonRow
                    key={guard.id}
                    person={guard}
                    badge={
                      onDutySince[guard.id] ? (
                        <span className="inline-flex min-h-[30px] items-center rounded-full whitespace-nowrap bg-accent/45 px-3 text-sm font-semibold text-[#354800]">
                          On duty since {onDutySince[guard.id]}
                        </span>
                      ) : undefined
                    }
                    note="Off duty"
                    actions={
                      <>
                        <button type="button" onClick={() => openPanel(guard)} aria-label={`Edit ${guard.full_name}`} className={iconButton}>
                          <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
                        </button>
                        <ConfirmDialog
                          triggerLabel={`Remove ${guard.full_name}`}
                          hideTriggerLabel
                          triggerIcon={removeIcon}
                          triggerClassName={dangerIconButton}
                          title={`Remove ${guard.full_name}?`}
                          description="This deletes their login entirely. They won't be able to sign in again, and this can't be undone."
                          confirmLabel="Remove"
                          onConfirm={() => remove(guard)}
                        />
                      </>
                    }
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <SidePanel open={panel.open} onClose={closePanel} title={panel.guard ? "Edit guard" : "Add a guard"}>
        <GuardForm key={panel.form} guard={panel.guard} onDone={closePanel} />
      </SidePanel>
    </>
  );
}
