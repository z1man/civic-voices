import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading volunteer opportunities">
      <PageHeader eyebrow="Volunteer · Bellevue & the Eastside" title="Find a way to help" description="Gathering verified opportunities…" emoji="handshake" tone="leaf" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="mt-5 h-24 rounded-xl" />
      <div className="mt-12 space-y-3">
        <Skeleton className="h-6 w-56" />
        <div className="flex gap-2">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-9 w-24 rounded-full" />)}
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="space-y-3 rounded-2xl bg-card p-6 ring-1 ring-foreground/8">
            <div className="flex justify-between">
              <Skeleton className="h-6 w-28 rounded-full" />
              <Skeleton className="size-11 rounded-xl" />
            </div>
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="mt-4 h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
