import { ListSkeleton, PageSkeleton } from "../../page-skeleton";

export default function ExpectedLoading() {
  return (
    <PageSkeleton title="Visitor log">
      <ListSkeleton />
    </PageSkeleton>
  );
}
