import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading feedback">
      <PageHeader title="Feedback" description="Collecting what members said…" emoji="thought-balloon" tone="berry" />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => <Skeleton key={item} className="h-28 rounded-xl" />)}
      </div>
      <div className="grid gap-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="flex gap-4 rounded-xl bg-card p-6 ring-1 ring-foreground/8">
            <Skeleton className="hidden size-14 rounded-2xl sm:block" />
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-3 w-48" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-5 w-64 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
