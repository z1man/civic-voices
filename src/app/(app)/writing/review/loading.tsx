import { ReviewListHeader } from "@/modules/writing/components/page-headers";
import { ReviewListSkeleton } from "@/modules/writing/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading shared drafts">
      <ReviewListHeader />
      <ReviewListSkeleton />
    </div>
  );
}
