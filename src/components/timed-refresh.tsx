"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const EVERY_MS = 60_000;

// Refetches the page once a minute while someone is looking at it. Whether a
// visitor can still arrive changes with the clock, which no database change
// announces.
export function TimedRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) router.refresh();
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
