import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading feedback">
      <PageHeader title="Feedback" description="Gathering your conversations…" emoji="thought-balloon" tone="berry" />
      <div className="grid gap-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="flex items-center gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/8">
            <Skeleton className="size-12 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-28 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
