import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading your service hours">
      <PageHeader title="My service hours" description="Adding up your hours…" emoji="handshake" tone="leaf" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => <Skeleton key={item} className="h-28 rounded-xl" />)}
      </div>
      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-[32rem] rounded-xl" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-6 w-36" />
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-9 w-24 rounded-full" />)}
          </div>
          {[1, 2, 3].map((item) => (
            <div key={item} className="flex gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/8">
              <Skeleton className="h-16 w-13 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-6 w-36 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
