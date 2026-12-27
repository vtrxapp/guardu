import { SkeletonBlock } from "@/components/skeleton-block";
import { PageSkeleton } from "../page-skeleton";

export default function ScheduleLoading() {
  return (
    <PageSkeleton title="Duty schedule">
      <SkeletonBlock className="h-11 w-72" />
      <div className="grid gap-3 @4xl:grid-cols-7 @4xl:gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <SkeletonBlock key={i} className="h-40 !rounded-[26px] @4xl:h-80" />
        ))}
      </div>
    </PageSkeleton>
  );
}
