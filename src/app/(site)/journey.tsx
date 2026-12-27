"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useSceneProgress } from "./scene";

const STEPS = [
  {
    title: "Invited",
    text: "Chipo at 14 Acacia Drive invites Tariro for this evening: a name, a number plate and a time.",
  },
  {
    title: "Sent a code",
    text: "Vaultex makes a six-digit code that works once. Chipo sends it to Tariro on WhatsApp.",
  },
  {
    title: "Checked at the gate",
    text: "Tariro gives the code. The guard sees the name, the house and the car, and confirms.",
  },
  {
    title: "On the record",
    text: "Chipo gets a notification. The manager’s log has the time, the house and the guard who let Tariro in.",
  },
];

// The visitor's road through the plan, in the picture's own pixels
// (1100 x 1650): up the lane, left of the gatehouse, then right to the door.
const ROAD = "M292 1578V412Q292 356 348 356H834Q890 356 890 300V260";
const GATE_AT = 388; // how far along the road the car waits for the guard
const PARK_BEFORE_END = 210;

const between = (value: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// One visitor's journey, seen from straight above. On a large screen it
// holds still while the reader scrolls through the four steps; on a phone it
// plays as the plan comes into view.
export function Journey() {
  const section = useRef<HTMLDivElement>(null);
  const line = useRef<SVGGElement>(null);
  const road = useRef<SVGPathElement>(null);
  const car = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(3);
  const [open, setOpen] = useState(true);

  useSceneProgress(section, (p) => {
    setStep(p < 0.2 ? 0 : p < 0.44 ? 1 : p < 0.72 ? 2 : 3);
    setOpen(p > 0.61);
    // The line leaves the front door and reaches the road outside.
    line.current?.style.setProperty("stroke-dashoffset", String(between(p, 0.18, 0.42) - 1));
    if (!road.current || !car.current) return;
    const length = road.current.getTotalLength();
    const drive = between(p, 0.44, 0.58) * GATE_AT + between(p, 0.7, 0.94) * (length - PARK_BEFORE_END - GATE_AT);
    const at = road.current.getPointAtLength(drive);
    const ahead = road.current.getPointAtLength(drive + 2);
    const angle = Math.atan2(ahead.y - at.y, ahead.x - at.x) + Math.PI / 2;
    car.current.style.left = `${(at.x / 1100) * 100}%`;
    car.current.style.top = `${(at.y / 1650) * 100}%`;
    car.current.style.rotate = `${angle}rad`;
    car.current.style.opacity = String(between(p, 0.42, 0.47));
  });

  return (
    <div ref={section} className="journey">
      <div className="journey-pin mx-auto grid max-w-[1560px] items-center gap-12 px-5 py-24 md:px-[5vw] lg:grid-cols-[1fr_auto] lg:gap-[8vw] lg:pt-24 lg:pb-8">
        <div>
          <h2 className="journey-title max-w-[14ch] text-[clamp(38px,5vw,72px)] leading-none font-medium tracking-[-0.04em] text-balance">One visitor, start to finish</h2>
          <ol className="journey-steps mt-10 grid gap-x-12 gap-y-8 lg:mt-12">
            {STEPS.map((item, index) => (
              <li key={item.title} data-active={index === step ? "" : undefined} className="journey-step grid grid-cols-[2.2ch_1fr] gap-x-3">
                <span aria-hidden="true" className="text-[22px] leading-7 font-medium text-accent">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-[22px] leading-7 font-medium tracking-[-0.02em]">{item.title}</h3>
                  <p className="mt-1.5 max-w-[44ch] text-[17px] leading-relaxed text-white/70">{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div
          data-focus
          role="img"
          aria-label="The estate seen from above. A lime line runs from the road, through the gate, to number 14, and a car follows it."
          className="plan relative mx-auto aspect-[2/3] w-full max-w-[420px] overflow-hidden rounded-[20px] lg:h-[calc(100svh-128px)] lg:max-h-[860px] lg:w-auto lg:max-w-none"
        >
          <Image src="/site/plan-shut.webp" alt="" width={1100} height={1650} sizes="(min-width: 1024px) 560px, 420px" />
          <Image
            src="/site/plan-open.webp"
            alt=""
            width={1100}
            height={1650}
            sizes="(min-width: 1024px) 560px, 420px"
            className="plan-open"
            style={{ opacity: open ? 1 : 0 }}
          />
          <svg viewBox="0 0 1100 1650" fill="none" strokeLinecap="round">
            <g ref={line} strokeDasharray="1 1">
              <path d={ROAD} pathLength={1} stroke="#cdf83c" strokeOpacity={0.35} strokeWidth={30} />
              <path ref={road} d={ROAD} pathLength={1} stroke="#cdf83c" strokeWidth={10} />
            </g>
          </svg>
          <div ref={car} className="absolute w-[9.1%] -translate-1/2" style={{ left: "72%", top: "21.6%", rotate: "90deg" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/site/car.webp" alt="" width={100} height={170} loading="lazy" className="w-full" />
          </div>
          <Image src="/site/canopy.webp" alt="" width={1100} height={1650} sizes="(min-width: 1024px) 560px, 420px" />
          <p className="absolute top-[2.4%] right-[3%] rounded-full bg-white px-3 py-1 text-[13px] font-medium text-navy">
            14 Acacia Drive
          </p>
        </div>
      </div>
    </div>
  );
}
