import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading your service record">
      <PageHeader size="compact" title="Service record" description="Preparing your record…" emoji="scroll" tone="leaf" />
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/8">
        <Skeleton className="h-16 rounded-none" />
        <div className="space-y-4 p-8">
          <Skeleton className="h-3 w-56" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-20 w-full" />
          {[1, 2, 3].map((item) => <Skeleton key={item} className="h-6 w-full" />)}
        </div>
      </div>
    </div>
  );
}
