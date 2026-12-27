"use client";

import Image from "next/image";
import { useState } from "react";

const PHONE = { width: 780, height: 1688 };
const TABLET = { width: 1680, height: 1168 };
const DESKTOP = { width: 1920, height: 1200 };

const ITEMS = [
  {
    title: "Visitor passes",
    text: "For one visit or for repeat days. Each has a six-digit code and a QR image, ready to send on WhatsApp.",
    screen: "resident-pass",
    size: PHONE,
  },
  {
    title: "People who visit often",
    text: "Residents save the people they see most and start a new invitation from their name.",
    screen: "resident-home",
    size: PHONE,
  },
  {
    title: "Checks at the gate",
    text: "The guard types the code or scans the QR and gets one clear answer, with the name, house and vehicle.",
    screen: "guard-yes",
    size: TABLET,
  },
  {
    title: "Visitors without a code",
    text: "The guard finds the house, calls the resident and records who said yes.",
    screen: "guard-call",
    size: TABLET,
  },
  {
    title: "The day at a glance",
    text: "Who is inside, how many arrived, how many were turned away and who is on duty.",
    screen: "manager-overview",
    size: DESKTOP,
  },
  {
    title: "The visitor log",
    text: "Search by name, house, number plate or code, then download what you find as a spreadsheet.",
    screen: "manager-log",
    size: DESKTOP,
  },
  {
    title: "Guard duty schedule",
    text: "Day and night shifts for the week, with the gaps showing, ready to share with the team.",
    screen: "manager-schedule",
    size: DESKTOP,
  },
  {
    title: "The blocked list",
    text: "People and vehicles the gate turns away, even when they have a code that works.",
    screen: "manager-blocked",
    size: DESKTOP,
  },
];

export function Included() {
  const [open, setOpen] = useState(0);
  const shown = ITEMS[open];

  const screen = (item: (typeof ITEMS)[number], sizes: string) => (
    <Image
      key={item.screen}
      src={`/site/screens/${item.screen}.webp`}
      alt={`The Vaultex screen for ${item.title.toLowerCase()}`}
      {...item.size}
      sizes={sizes}
      className={`included-screen mx-auto h-auto rounded-[14px] shadow-[0_24px_60px_-24px_rgb(11_20_36/0.45)] ${
        item.size === PHONE ? "w-full max-w-[300px] rounded-[28px]" : "w-full"
      }`}
    />
  );

  return (
    <div className="mt-12 grid gap-[5vw] lg:mt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <ul className="border-t border-night/20">
        {ITEMS.map((item, index) => {
          const isOpen = index === open;
          return (
            <li key={item.title} className="border-b border-night/20">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`included-${index}`}
                  onClick={() => setOpen(index)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse" && window.innerWidth >= 1024) setOpen(index);
                  }}
                  className={`flex min-h-16 w-full items-center py-3 text-left text-[clamp(24px,2.5vw,38px)] leading-tight font-medium tracking-[-0.03em] transition-colors duration-150 ${
                    isOpen ? "text-night" : "text-night/60 hover:text-night"
                  }`}
                >
                  {item.title}
                </button>
              </h3>
              <div id={`included-${index}`} data-open={isOpen ? "" : undefined} className="included-panel">
                <div className="overflow-hidden">
                  <p className="max-w-[44ch] pb-6 text-[17px] leading-relaxed text-night/75">{item.text}</p>
                  {isOpen ? <div className="px-1 pb-8 lg:hidden">{screen(item, "(min-width: 640px) 600px, 100vw")}</div> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden lg:block">
        <div className="sticky top-24 flex h-[calc(100svh-128px)] max-h-[640px] items-center [&_img]:max-h-full">
          {screen(shown, "50vw")}
        </div>
      </div>
    </div>
  );
}
