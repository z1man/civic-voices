import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading opportunities">
      <PageHeader title="Opportunities" description="Loading the verified listings…" emoji="handshake" tone="leaf" />
      <div className="mb-5 flex gap-2">
        {[1, 2, 3].map((item) => <Skeleton key={item} className="h-9 w-24 rounded-full" />)}
      </div>
      <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card ring-1 ring-foreground/8">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="size-11 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-5 w-72 rounded-full" />
            </div>
            <Skeleton className="hidden h-8 w-40 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
