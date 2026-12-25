import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading meetings">
      <PageHeader title="Meetings" description="Gathering the term schedule…" emoji="calendar" tone="coral" />
      <div className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="mb-5 flex gap-2">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-9 w-28 rounded-full" />
        ))}
      </div>
      <Skeleton className="mb-3 h-6 w-36" />
      <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-16 w-12 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-8 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
