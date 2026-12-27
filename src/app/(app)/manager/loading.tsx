import { SkeletonBlock } from "@/components/skeleton-block";
import { ListSkeleton, PageSkeleton } from "./page-skeleton";

export default function OverviewLoading() {
  return (
    <PageSkeleton title="Overview">
      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <SkeletonBlock key={i} className="h-[136px] !rounded-[26px]" />
        ))}
      </div>
      <div className="grid gap-3 @3xl:grid-cols-3">
        <SkeletonBlock className="h-[340px] !rounded-[26px] @3xl:col-span-2" />
        <SkeletonBlock className="h-[340px] !rounded-[26px]" />
      </div>
      <ListSkeleton />
    </PageSkeleton>
  );
}
