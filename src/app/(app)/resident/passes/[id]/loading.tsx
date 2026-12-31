"use client";

import { useSearchParams } from "next/navigation";
import { SkeletonBlock } from "@/components/skeleton-block";
import { ThreeDotLoader } from "@/components/three-dot-loader";

export default function PassLoading() {
  // A pass that was just created opens like a gate, so wait on the closed
  // gate rather than flashing a different screen first.
  if (useSearchParams().get("created")) {
    return (
      <main aria-label="Loading" className="flex flex-1 items-center justify-center bg-panel text-accent">
        <ThreeDotLoader />
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col bg-bg">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-5">
        <SkeletonBlock className="h-12 w-40 !rounded-full" />
        <SkeletonBlock className="h-10 w-64 !rounded-full" />
        <SkeletonBlock className="h-80 !rounded-[32px]" />
        <SkeletonBlock className="h-[58px] !rounded-full" />
      </div>
    </main>
  );
}
