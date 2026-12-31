"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, Phone, Search, X } from "lucide-react";
import { Button } from "@/components/button";
import { getHouseContacts, logManualEntry, type HouseContact, type HouseOption } from "./actions";

const CALL_WAIT_SECONDS = 30;

const inputClass =
  "h-14 w-full rounded-[20px] border border-navy/20 bg-card px-4 text-lg text-navy outline-none focus:border-navy focus:ring-2 focus:ring-accent";

type Decision = "allow" | "deny";

// For a visitor with no code: find the house, phone the resident, then
// either type in the code they give or log their yes or no by hand. All of
// its state lives here, so leaving this view always starts it afresh.
export function CallResident({
  houses,
  onFormOpenChange,
  onEnterCode,
  onLogged,
}: {
  houses: HouseOption[];
  /** The entry form is open, so a tap on the keypad must not wipe it. */
  onFormOpenChange: (open: boolean) => void;
  onEnterCode: () => void;
  onLogged: (decision: Decision, visitorName: string) => void;
}) {
  const [selectedHouse, setSelectedHouse] = useState<HouseOption | null>(null);
  const [houseQuery, setHouseQuery] = useState("");
  const [contacts, setContacts] = useState<HouseContact[] | null>(null);
  const [contactsFailed, setContactsFailed] = useState(false);
  // Houses already come alphabetically ordered. With no search typed yet,
  // only show the first few so the guard isn't scanning a long list -
  // they can always narrow it down by typing instead.
  const query = houseQuery.trim().toLowerCase();
  const filteredHouses = query ? houses.filter((h) => h.label.toLowerCase().includes(query)) : houses.slice(0, 4);

  const [decision, setDecision] = useState<Decision>("allow");
  const [choosingContact, setChoosingContact] = useState(false);
  const [contact, setContact] = useState<HouseContact | null>(null);
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The guard can only log a phone-approved (or denied) entry after
  // actually spending CALL_WAIT_SECONDS on the call, so they can't
  // short-circuit calling the resident.
  const [canLogDecision, setCanLogDecision] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CALL_WAIT_SECONDS);
  const callTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopTimers() {
    if (callTimeoutRef.current) clearTimeout(callTimeoutRef.current);
    if (callIntervalRef.current) clearInterval(callIntervalRef.current);
    callTimeoutRef.current = null;
    callIntervalRef.current = null;
  }

  function resetCallTimer() {
    stopTimers();
    setCanLogDecision(false);
    setSecondsLeft(CALL_WAIT_SECONDS);
  }

  function startCallTimer() {
    resetCallTimer();
    callIntervalRef.current = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    callTimeoutRef.current = setTimeout(() => {
      setCanLogDecision(true);
    }, CALL_WAIT_SECONDS * 1000);
  }

  // Bumped on every selectHouse call, and on leaving, so a contacts response
  // for a house the guard has already moved away from can't land on top of
  // the newer one (or start a call timer after this view is gone).
  const houseRequestRef = useRef(0);

  useEffect(
    () => () => {
      houseRequestRef.current++;
      stopTimers();
    },
    [],
  );

  async function selectHouse(house: HouseOption | null) {
    const requestId = ++houseRequestRef.current;
    setSelectedHouse(house);
    setContacts(null);
    setContactsFailed(false);
    setChoosingContact(false);
    resetCallTimer();
    if (!house) {
      setHouseQuery("");
      return;
    }
    try {
      const houseContacts = await getHouseContacts(house.id);
      if (houseRequestRef.current !== requestId) return;
      setContacts(houseContacts);
      if (houseContacts.length > 0) startCallTimer();
    } catch {
      if (houseRequestRef.current !== requestId) return;
      setContactsFailed(true);
    }
  }

  function openForm(forContact: HouseContact) {
    setContact(forContact);
    setChoosingContact(false);
    setVisitorName("");
    setVisitorPhone("");
    setVehiclePlate("");
    setError(null);
    onFormOpenChange(true);
  }

  function closeForm() {
    setContact(null);
    onFormOpenChange(false);
  }

  function choose(next: Decision) {
    if (!contacts || contacts.length === 0) return;
    setDecision(next);
    if (contacts.length === 1) openForm(contacts[0]);
    else setChoosingContact(true);
  }

  async function submit() {
    if (!contact || !selectedHouse || submitting) return;
    const name = visitorName.trim();
    if (!name) {
      setError("Enter the visitor's name.");
      return;
    }
    if (!visitorPhone.trim()) {
      setError("Enter the visitor's phone number.");
      return;
    }
    if (!vehiclePlate.trim()) {
      setError("Enter the vehicle's plate number.");
      return;
    }
    setSubmitting(true);
    setError(null);
    let res;
    try {
      res = await logManualEntry({
        houseId: selectedHouse.id,
        approvedByProfileId: contact.id,
        visitorName: name,
        visitorPhone,
        vehiclePlate,
        decision,
      });
    } catch {
      setSubmitting(false);
      setError("Something went wrong logging that entry. Please try again.");
      return;
    }
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onLogged(decision, name);
  }

  if (contact) {
    return (
      <form
        className="flex flex-1 flex-col p-6 split:px-9 split:py-7"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.03em]">
          {decision === "allow" ? `${contact.full_name} said yes` : `${contact.full_name} said no`}
        </h2>
        <p className="mt-1.5 text-base text-navy/65">
          {decision === "allow"
            ? "Only log this if they agreed on the phone. Who is the visitor?"
            : "This records that the visitor was turned away. Who are they?"}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2">
          <label className="flex flex-col gap-1.5 min-[480px]:col-span-2">
            <span className="text-[15px] font-semibold">Visitor&apos;s name</span>
            <input
              type="text"
              autoComplete="off"
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[15px] font-semibold">Visitor&apos;s phone</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={visitorPhone}
              onChange={(e) => setVisitorPhone(e.target.value)}
              placeholder="077 123 4567"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[15px] font-semibold">Vehicle plate</span>
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-[20px] bg-danger/10 px-4 py-3 text-base font-medium text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-auto grid grid-cols-[1fr_auto] gap-3 pt-6">
          <Button
            type="submit"
            variant={decision === "allow" ? "primary" : "danger"}
            size="xl"
            icon={
              decision === "allow" ? <Check className="h-5 w-5" aria-hidden="true" /> : <X className="h-5 w-5" aria-hidden="true" />
            }
            loading={submitting}
            loadingText="Logging..."
          >
            {decision === "allow" ? "Let in and log" : "Log as turned away"}
          </Button>
          <Button variant="on-color" size="xl" disabled={submitting} onClick={closeForm}>
            Back
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-1 flex-col p-6 split:px-9 split:py-7">
      <Button
        variant="ghost"
        size="md"
        fullWidth={false}
        className="-mt-2 -ml-4 self-start"
        icon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
        onClick={onEnterCode}
      >
        Back
      </Button>
      <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] split:text-[34px]">Call the resident</h2>
      <p className="mt-1.5 text-base text-navy/65">
        Ask them for the visitor&apos;s 6-digit code and type it in. If they have no code but say yes, you can log it here.
      </p>

      <div className="mt-5 flex flex-col gap-3">
        {houses.length === 0 ? (
          <p className="text-base text-navy/65">No houses have been set up for this estate yet.</p>
        ) : selectedHouse ? (
          <div className="flex min-h-14 items-center justify-between gap-3 rounded-[20px] bg-well py-1 pr-1 pl-5">
            <span className="text-lg font-semibold">{selectedHouse.label}</span>
            <button
              type="button"
              className="h-12 rounded-2xl px-4 text-base font-semibold text-success active:bg-navy/5"
              onClick={() => selectHouse(null)}
            >
              Change
            </button>
          </div>
        ) : (
          <>
            <label className="relative block">
              <span className="sr-only">Which house are they visiting?</span>
              <Search className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-navy/50" aria-hidden="true" />
              <input
                type="text"
                autoComplete="off"
                value={houseQuery}
                onChange={(e) => setHouseQuery(e.target.value)}
                placeholder="Which house are they visiting?"
                className={`${inputClass} pl-12`}
              />
            </label>
            {filteredHouses.length === 0 ? (
              <p className="text-base text-navy/65">No houses match &quot;{houseQuery}&quot;.</p>
            ) : (
              <ul className="flex flex-col gap-2 split:max-h-[40vh] split:overflow-y-auto">
                {filteredHouses.map((house) => (
                  <li key={house.id}>
                    <button
                      type="button"
                      className="min-h-14 w-full rounded-[20px] bg-well px-5 py-3 text-left text-lg font-medium active:bg-navy/10"
                      onClick={() => selectHouse(house)}
                    >
                      {house.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!query && houses.length > filteredHouses.length ? (
              <p className="text-[15px] text-navy/65">
                Showing {filteredHouses.length} of {houses.length} houses. Type to find the rest.
              </p>
            ) : null}
          </>
        )}

        {contactsFailed && selectedHouse ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[20px] bg-danger/10 py-2 pr-2 pl-5">
            <p className="flex-1 text-base font-medium text-danger">Couldn&apos;t load the residents.</p>
            <Button variant="outline" size="md" fullWidth={false} onClick={() => selectHouse(selectedHouse)}>
              Try again
            </Button>
          </div>
        ) : null}
        {selectedHouse && !contacts && !contactsFailed ? (
          <div className="h-20 animate-pulse rounded-[20px] bg-navy/10" role="status" aria-label="Finding the residents" />
        ) : null}

        {contacts ? (
          contacts.length === 0 ? (
            <p className="text-base text-navy/65">No residents are registered at this house.</p>
          ) : (
            <ul className="divide-y divide-navy/10">
              {contacts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <p className="text-lg font-semibold">{c.full_name}</p>
                  {c.phone ? (
                    <a
                      href={`tel:${c.phone}`}
                      className="flex h-13 items-center gap-2.5 rounded-full bg-solid px-6 text-lg font-semibold text-white active:bg-solid/85"
                    >
                      <Phone className="h-5 w-5" aria-hidden="true" />
                      {c.phone}
                    </a>
                  ) : (
                    <p className="text-base text-navy/65">No phone number on file.</p>
                  )}
                </li>
              ))}
            </ul>
          )
        ) : null}
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        {choosingContact && contacts ? (
          <>
            <p className="text-lg font-semibold">Who did you speak to?</p>
            <ul className="flex flex-col gap-2">
              {contacts.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="min-h-14 w-full rounded-[20px] bg-well px-5 py-3 text-left text-lg font-medium active:bg-navy/10"
                    onClick={() => openForm(c)}
                  >
                    {c.full_name}
                  </button>
                </li>
              ))}
            </ul>
            <Button variant="ghost" size="md" onClick={() => setChoosingContact(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            {contacts && contacts.length > 0 ? (
              canLogDecision ? (
                <div className="grid grid-cols-2 gap-3">
                  <Button size="xl" icon={<Check className="h-5 w-5" aria-hidden="true" />} onClick={() => choose("allow")}>
                    They said yes
                  </Button>
                  <Button
                    variant="on-color"
                    size="xl"
                    className="text-danger"
                    icon={<X className="h-5 w-5" aria-hidden="true" />}
                    onClick={() => choose("deny")}
                  >
                    They said no
                  </Button>
                </div>
              ) : (
                <p className="rounded-[20px] bg-well px-5 py-4 text-center text-base text-navy/75">
                  Call them first. You can log their answer in {secondsLeft}s.
                </p>
              )
            ) : null}
            {/* With the keypad beside this panel the guard just types. */}
            <Button variant="secondary" size="xl" className="split:hidden" onClick={onEnterCode}>
              Got the code, type it in
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
