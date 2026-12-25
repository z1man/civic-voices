import { Skeleton } from "@/components/ui/skeleton";
import { QaQuestionSkeleton } from "@/modules/qa/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the question">
      <div aria-hidden className="relative mb-8 border-b border-border/80 pb-6 sm:mb-10 sm:pb-8">
        <Skeleton className="mb-4 h-4 w-32" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-7 w-full max-w-xl" />
            <Skeleton className="h-7 w-2/3 max-w-md" />
          </div>
        </div>
        <div className="mt-6 flex gap-2">
          <Skeleton className="h-6 w-40 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      </div>
      <QaQuestionSkeleton />
    </div>
  );
}
