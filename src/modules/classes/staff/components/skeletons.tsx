import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Rows on a card, for the lists and tables under the class tabs. The class header stays in place while they load. */
export function RowsSkeleton({ rows = 6, avatar = false }: { rows?: number; avatar?: boolean }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className={cn("shrink-0", avatar ? "size-8 rounded-full" : "size-12 rounded-xl")} />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function TabSkeleton({ children }: { children?: React.ReactNode }) {
  return (
    <div aria-busy="true" className="animate-in duration-300 fade-in">
      <span role="status" className="sr-only">
        Loading…
      </span>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72 max-w-[60vw]" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      {children ?? <RowsSkeleton />}
    </div>
  );
}
