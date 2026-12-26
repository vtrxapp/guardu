import { ListSkeleton, PageSkeleton } from "../page-skeleton";

export default function BlockedLoading() {
  return (
    <PageSkeleton title="Blocked list">
      <ListSkeleton />
    </PageSkeleton>
  );
}
