import { ListSkeleton, PageSkeleton } from "../page-skeleton";

export default function GuardsLoading() {
  return (
    <PageSkeleton title="Guards">
      <ListSkeleton />
    </PageSkeleton>
  );
}
