import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FormSkeleton } from "@/modules/forum/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the editor">
      <PageHeader size="compact" title="Start a discussion" description="Getting a fresh page ready…" emoji="speech-balloon" tone="teal" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <FormSkeleton />
        <Skeleton aria-hidden className="h-56 w-full rounded-xl" />
      </div>
    </div>
  );
}
