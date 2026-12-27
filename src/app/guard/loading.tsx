import { SkeletonBlock } from "@/components/skeleton-block";

export default function GateLoading() {
  return (
    <div className="grid flex-1 grid-rows-[6rem_1fr] gap-3 split:grid-cols-[minmax(0,1fr)_minmax(20rem,37%)] split:grid-rows-1 split:gap-4">
      <SkeletonBlock className="!rounded-[32px]" />
      <SkeletonBlock className="!rounded-[32px] !bg-navy/20" />
    </div>
  );
}
