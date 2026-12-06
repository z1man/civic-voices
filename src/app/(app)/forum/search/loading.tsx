import { Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ThreadListSkeleton } from "@/modules/forum/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Searching the forum">
      <PageHeader size="compact" title="Search the forum" description="Looking through discussions…" icon={Search} tone="teal">
        <Skeleton aria-hidden className="h-10 w-full max-w-2xl" />
      </PageHeader>
      <div aria-hidden className="mb-5 space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
      <ThreadListSkeleton rows={4} />
    </div>
  );
}
