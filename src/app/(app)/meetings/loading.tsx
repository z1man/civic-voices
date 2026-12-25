import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading meetings">
      <PageHeader title="Meetings" description="Getting the club calendar ready…" emoji="calendar" tone="coral" />
      <div className="overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-foreground/8">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:p-7">
          <Skeleton className="h-28 w-20 rounded-xl sm:w-24" />
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-6 w-48 rounded-full" />
            <Skeleton className="h-10 w-72 max-w-full" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <Skeleton className="h-4 w-56" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border/70 bg-muted/40 px-5 py-4 sm:px-7">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-9 w-28 rounded-full" />
          ))}
        </div>
      </div>
      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <Skeleton className="h-6 w-40" />
          <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-16 w-12 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4 lg:col-span-4">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
