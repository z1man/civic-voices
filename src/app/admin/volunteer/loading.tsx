import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading volunteer hours">
      <PageHeader title="Volunteer hours" description="Collecting logged hours…" emoji="handshake" tone="leaf" />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-28 rounded-xl" />)}
      </div>
      <div className="mb-5 flex gap-2">
        {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-9 w-32 rounded-full" />)}
      </div>
      <div className="grid gap-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="space-y-3 rounded-xl bg-card p-6 ring-1 ring-foreground/8">
            <div className="flex justify-between">
              <Skeleton className="h-7 w-56 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-9 w-48" />
          </div>
        ))}
      </div>
    </div>
  );
}
