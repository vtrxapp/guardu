import type { ReactNode } from "react";
import { SkeletonBlock } from "@/components/skeleton-block";

// The shape every manager page shares while its data loads: the title is
// already there, since that much is known.
export function PageSkeleton({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[34px]">{title}</h1>
      <SkeletonBlock className="h-4 w-56" />
      {children}
    </>
  );
}

export function ListSkeleton() {
  return (
    <div className="flex flex-col gap-5 rounded-[26px] bg-white p-5">
      <SkeletonBlock className="h-11 max-w-md" />
      {Array.from({ length: 5 }, (_, i) => (
        <SkeletonBlock key={i} className="h-11" />
      ))}
    </div>
  );
}
