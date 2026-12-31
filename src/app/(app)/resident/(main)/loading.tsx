import { SkeletonBlock } from "@/components/skeleton-block";

export default function ResidentHomeLoading() {
  return (
    <div className="flex flex-1 flex-col bg-panel lg:grid lg:grid-cols-[minmax(22rem,28rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5 p-5 lg:p-8">
        <SkeletonBlock className="h-12 !rounded-full !bg-white/10" />
        <SkeletonBlock className="h-44 !rounded-[28px] !bg-white/10" />
      </div>
      <div className="flex flex-1 flex-col gap-3 rounded-t-[32px] bg-bg px-5 pt-6 pb-32 lg:rounded-t-none lg:rounded-l-[32px] lg:px-10 lg:pt-10">
        <SkeletonBlock className="mb-3 h-24" />
        <SkeletonBlock className="h-14 !rounded-full" />
        <SkeletonBlock className="h-[4.5rem] !rounded-[22px]" />
        <SkeletonBlock className="h-[4.5rem] !rounded-[22px]" />
      </div>
    </div>
  );
}
