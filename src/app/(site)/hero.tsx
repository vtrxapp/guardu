"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSceneProgress } from "./scene";

const FRAMES = { wide: { folder: "/site/hero/", count: 28 }, phone: { folder: "/site/hero-phone/", count: 16 } };
const PHONE = "(max-width: 859px)";
const STAGES = ["Waiting at the gate", "The guard lets them in", "On the way to the house"];

const file = (folder: string, index: number) => `${folder}${String(index).padStart(2, "0")}.webp`;

// A size alone isn't enough: it is known while the rest is still arriving, and
// a half-arrived picture draws nothing.
const hasArrived = (picture: HTMLImageElement) => picture.complete && picture.naturalWidth > 0;

// The gate opens and the car drives in as the page is scrolled: a run of
// still pictures drawn one at a time. The first is an ordinary picture that
// arrives with the page. The rest are only fetched once the page has loaded,
// and not at all for someone saving data or avoiding movement.
export function Hero({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const model = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLImageElement[]>([]);
  const progress = useRef(0);
  const [stage, setStage] = useState(0);

  const draw = () => {
    const context = canvas.current?.getContext("2d");
    if (!context || frames.current.length === 0) return;
    // The nearest picture that has arrived, so a slow connection still
    // moves instead of stopping.
    let index = Math.round(progress.current * (frames.current.length - 1));
    while (index > 0 && !hasArrived(frames.current[index])) index--;
    const picture = frames.current[index];
    if (!hasArrived(picture)) return;
    const { width, height } = context.canvas;
    context.clearRect(0, 0, width, height);
    context.drawImage(picture, 0, 0, width, height);
    model.current?.setAttribute("data-playing", "");
  };

  useSceneProgress(scene, (value) => {
    progress.current = value;
    setStage(value < 0.12 ? 0 : value < 0.55 ? 1 : 2);
    draw();
  });

  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

    const load = () => {
      frames.current = [];
      model.current?.removeAttribute("data-playing");
      if (still.matches || connection?.saveData || !canvas.current) return;
      const { folder, count } = phone.matches ? FRAMES.phone : FRAMES.wide;
      canvas.current.width = phone.matches ? 880 : 1600;
      canvas.current.height = phone.matches ? 880 : 900;
      frames.current = Array.from({ length: count }, (_, index) => {
        const picture = new Image();
        picture.onload = draw;
        picture.src = file(folder, index);
        return picture;
      });
    };

    if (document.readyState === "complete") load();
    else window.addEventListener("load", load, { once: true });
    phone.addEventListener("change", load);
    still.addEventListener("change", load);
    return () => {
      window.removeEventListener("load", load);
      phone.removeEventListener("change", load);
      still.removeEventListener("change", load);
      frames.current = [];
    };
  }, []);

  return (
    <div ref={scene} className="hero-scene bg-navy">
      <div className="hero-pin relative h-svh min-h-[600px] overflow-hidden text-white">
        <div ref={model} className="hero-model sinks" role="img" aria-label="A scale model of an estate entrance at dusk. A lime line runs from a waiting car, through the gate, to one lit front door.">
          <picture>
            <source media={`(prefers-reduced-motion: reduce) and ${PHONE}`} srcSet={file(FRAMES.phone.folder, 7)} />
            <source media="(prefers-reduced-motion: reduce)" srcSet={file(FRAMES.wide.folder, 13)} />
            <source media={PHONE} srcSet={file(FRAMES.phone.folder, 0)} />
            <img src={file(FRAMES.wide.folder, 0)} alt="" width={1600} height={900} fetchPriority="high" className="h-full w-full" />
          </picture>
          <canvas ref={canvas} />
        </div>
        {children}
        <p aria-hidden="true" className="absolute bottom-7 left-[3.2vw] hidden items-center gap-3 rounded-full bg-navy/80 py-2 pr-5 pl-3 text-[15px] motion-reduce:!hidden md:flex">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          {STAGES[stage]}
        </p>
      </div>
    </div>
  );
}
