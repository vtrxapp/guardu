import { SkeletonBlock } from "@/components/skeleton-block";

export default function PhoneVisitLoading() {
  return (
    <main className="flex flex-1 flex-col bg-bg">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-5">
        <SkeletonBlock className="h-12 w-40 !rounded-full" />
        <SkeletonBlock className="h-10 w-64 !rounded-full" />
        <SkeletonBlock className="h-56 !rounded-[32px]" />
        <SkeletonBlock className="h-48 !rounded-[28px]" />
      </div>
    </main>
  );
}
