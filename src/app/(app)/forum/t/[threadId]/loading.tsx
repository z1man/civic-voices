import { Skeleton } from "@/components/ui/skeleton";
import { ThreadSkeleton } from "@/modules/forum/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the discussion">
      <div aria-hidden className="mb-8 space-y-4 border-b border-border/80 pb-6 sm:mb-10">
        <Skeleton className="h-4 w-56" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-80 max-w-[60vw]" />
          </div>
        </div>
      </div>
      <ThreadSkeleton />
    </div>
  );
}
