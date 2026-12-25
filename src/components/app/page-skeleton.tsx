import { Skeleton } from "@/components/ui/skeleton";

/** Generic page skeleton (header + stat cards + list) for `loading.tsx` files inside the shells. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in fade-in duration-300">
      <span className="sr-only">Loading…</span>
      <div className="mb-8 flex items-center gap-5 border-b border-border/80 pb-8 sm:mb-10">
        <Skeleton className="size-14 shrink-0 rounded-2xl sm:size-16" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-64 max-w-[70%]" />
          <Skeleton className="h-4 w-96 max-w-[85%]" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="size-10 rounded-xl" />
            </div>
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="mt-8 divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="size-10 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
