"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

// Reports how far the reader has scrolled through an element, 0 to 1, and
// only while it's on screen. If what's inside holds still (position: sticky),
// that runs from the top of the element to its end. Otherwise it runs as the
// element, or the part of it marked data-focus, scrolls up into view.
//
// Nothing is reported to someone who has asked for less movement, so a
// scene has to look finished without it.
export function useSceneProgress(ref: RefObject<HTMLElement | null>, onProgress: (progress: number) => void) {
  const latest = useRef(onProgress);
  useEffect(() => {
    latest.current = onProgress;
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const measure = () => {
      frame = 0;
      if (still.matches) return latest.current(1);
      const screen = window.innerHeight;
      const inside = element.firstElementChild;
      let progress: number;
      if (inside && getComputedStyle(inside).position === "sticky") {
        const { top, height } = element.getBoundingClientRect();
        progress = -top / (height - screen);
      } else {
        const { top } = (element.querySelector("[data-focus]") ?? element).getBoundingClientRect();
        progress = (screen * 0.75 - top) / (screen * 0.65);
      }
      latest.current(Math.min(1, Math.max(0, progress)));
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    const observer = new IntersectionObserver(([entry]) => {
      window.removeEventListener("scroll", request);
      if (entry.isIntersecting) window.addEventListener("scroll", request, { passive: true });
      request();
    });
    observer.observe(element);
    window.addEventListener("resize", request);
    still.addEventListener("change", request);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      still.removeEventListener("change", request);
    };
  }, [ref]);
}

// A block whose styles follow the scroll through "--p" (see site.css).
export function Scene({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useSceneProgress(ref, (progress) => ref.current?.style.setProperty("--p", progress.toFixed(3)));
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

// Lets everything marked data-rise come into place the first time it's seen.
export function Rises() {
  const pathname = usePathname();
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // Anything already above the screen has been scrolled past.
          if (!entry.isIntersecting && entry.boundingClientRect.top > 0) continue;
          entry.target.setAttribute("data-rise", "in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll('[data-rise]:not([data-rise="in"])').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [pathname]);
  return null;
}
