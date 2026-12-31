import { ListSkeleton, PageSkeleton } from "../page-skeleton";

export default function ResidentsLoading() {
  return (
    <PageSkeleton title="Households">
      <ListSkeleton />
    </PageSkeleton>
  );
}
