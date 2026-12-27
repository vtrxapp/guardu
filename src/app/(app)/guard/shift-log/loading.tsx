import { SkeletonBlock } from "@/components/skeleton-block";

export default function GuardListLoading() {
  return (
    <div className="flex flex-1 flex-col gap-4 rounded-[32px] bg-white p-6 split:px-9 split:py-8">
      <SkeletonBlock className="h-10 w-56" />
      <SkeletonBlock className="h-5 w-40" />
      <SkeletonBlock className="mt-4 h-16" />
      <SkeletonBlock className="h-16" />
      <SkeletonBlock className="h-16" />
    </div>
  );
}
