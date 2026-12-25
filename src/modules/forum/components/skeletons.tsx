import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Placeholder rows shaped like `ThreadList`. */
export function ThreadListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8", className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-start gap-4 px-5 py-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-5 w-10 self-center rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder cards shaped like `CategoryCard`. */
export function CategoryGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div aria-hidden className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4">
      {Array.from({ length: cards }, (_, index) => (
        <div key={index} className="space-y-4 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
          <div className="flex items-center gap-4">
            <Skeleton className="size-12 rounded-xl" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a thread page: the opening post and a few replies. */
export function ThreadSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="space-y-4 rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
        <div className="flex gap-2 pt-2">
          {[1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-8 w-12 rounded-full" />
          ))}
        </div>
      </div>
      <Skeleton className="h-6 w-32" />
      {[1, 2].map((item) => (
        <div key={item} className="space-y-3 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for the composer pages. */
export function FormSkeleton() {
  return (
    <div aria-hidden className="space-y-6 rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
      <div className="grid gap-2.5 sm:grid-cols-2">
        {[1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-16 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-56 w-full rounded-xl" />
      <div className="flex justify-end">
        <Skeleton className="h-10 w-36" />
      </div>
    </div>
  );
}
