import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryGridSkeleton, ThreadListSkeleton } from "@/modules/forum/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the forum">
      <PageHeader title="Forum" description="Gathering the latest conversations…" emoji="speech-balloon" tone="teal" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="min-w-0 space-y-12">
          <div className="space-y-5">
            <Skeleton className="h-6 w-40" />
            <CategoryGridSkeleton />
          </div>
          <div className="space-y-5">
            <Skeleton className="h-6 w-52" />
            <ThreadListSkeleton rows={4} />
          </div>
        </div>
        <div aria-hidden className="space-y-5">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
