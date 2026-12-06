import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the meeting">
      <PageHeader size="compact" title="Meeting" description="Opening the agenda…" emoji="calendar" tone="coral" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {[1, 2].map((item) => (
            <div key={item} className="space-y-3">
              <Skeleton className="h-6 w-32" />
              <div className="space-y-3 rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4 lg:col-span-4">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
