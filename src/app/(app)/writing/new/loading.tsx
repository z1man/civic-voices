import { Skeleton } from "@/components/ui/skeleton";
import { NewDraftSkeleton } from "@/modules/writing/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Opening a new page">
      <div aria-hidden className="mb-8 border-b border-border/80 pb-6">
        <Skeleton className="mb-4 h-4 w-40" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 rounded-2xl" />
          <Skeleton className="h-8 w-64 max-w-[70%]" />
        </div>
      </div>
      <NewDraftSkeleton />
    </div>
  );
}
