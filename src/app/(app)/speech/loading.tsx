import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div aria-busy="true" aria-label="Loading Speech Studio">
    <PageHeader title="Speech Studio" description="Getting your practice space ready…" emoji="microphone" tone="coral" />
    <div className="grid gap-4 sm:grid-cols-2">
      {[1, 2, 3, 4].map((item) => <div key={item} className="space-y-4 rounded-xl bg-card p-6 ring-1 ring-foreground/8">
        <Skeleton className="size-12 rounded-xl" /><Skeleton className="h-7 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" />
      </div>)}
    </div>
  </div>;
}
