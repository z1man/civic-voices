import { Skeleton } from "@/components/ui/skeleton";
import { ThreadListSkeleton } from "@/modules/forum/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading discussions">
      <div aria-hidden className="mb-8 space-y-4 border-b border-border/80 pb-8 sm:mb-10">
        <Skeleton className="h-4 w-40" />
        <div className="flex items-center gap-5">
          <Skeleton className="size-16 shrink-0 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        </div>
      </div>
      <div aria-hidden className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-9 w-72 max-w-full rounded-full" />
      </div>
      <ThreadListSkeleton rows={6} />
    </div>
  );
}
