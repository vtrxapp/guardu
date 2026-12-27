import { ListSkeleton, PageSkeleton } from "../page-skeleton";

export default function LogLoading() {
  return (
    <PageSkeleton title="Visitor log">
      <ListSkeleton />
    </PageSkeleton>
  );
}
