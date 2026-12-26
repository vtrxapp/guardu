import { SkeletonBlock } from "@/components/skeleton-block";

export default function NewPassLoading() {
  return (
    <main className="flex flex-1 flex-col bg-bg">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-5 pt-5">
        <SkeletonBlock className="h-12 w-60 !rounded-full" />
        <SkeletonBlock className="h-14 !rounded-full" />
        <SkeletonBlock className="h-16" />
        <SkeletonBlock className="h-16" />
        <SkeletonBlock className="h-16" />
      </div>
    </main>
  );
}
