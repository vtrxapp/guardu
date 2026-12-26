import { SkeletonBlock } from "@/components/skeleton-block";

export default function VisitorsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 px-5 pt-5 pb-32">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">Visitors</h1>
      <SkeletonBlock className="h-14" />
      <SkeletonBlock className="mb-3 h-11 !rounded-full" />
      {[0, 1, 2, 3].map((i) => (
        <SkeletonBlock key={i} className="h-[4.5rem] !rounded-[22px]" />
      ))}
    </div>
  );
}
