import { ListSkeleton, PageSkeleton } from "../page-skeleton";

export default function ResidentsLoading() {
  return (
    <PageSkeleton title="Residents and houses">
      <ListSkeleton />
    </PageSkeleton>
  );
}
