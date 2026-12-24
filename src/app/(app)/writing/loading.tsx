import { DeskHeader } from "@/modules/writing/components/page-headers";
import { DeskSkeleton } from "@/modules/writing/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the Writing Lab">
      <DeskHeader />
      <DeskSkeleton />
    </div>
  );
}
