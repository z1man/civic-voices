import { Skeleton } from "@/components/ui/skeleton";

export type AdminSkeletonVariant = "table" | "cards" | "form" | "list";

function HeaderSkeleton() {
  return (
    <div className="mb-8 flex items-center gap-5 border-b border-border/80 pb-8 sm:mb-10">
      <Skeleton className="size-14 shrink-0 rounded-2xl sm:size-16" />
      <div className="min-w-0 flex-1 space-y-3">
        <Skeleton className="h-8 w-56 max-w-[70%]" />
        <Skeleton className="h-4 w-[28rem] max-w-[85%]" />
      </div>
    </div>
  );
}

function Rows({ count, avatar = true }: { count: number; avatar?: boolean }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          {avatar && <Skeleton className="size-10 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
          <Skeleton className="size-8 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/** Route-level loading states shaped like each console page (announced politely). */
export function AdminSkeleton({ variant }: { variant: AdminSkeletonVariant }) {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in duration-300 fade-in">
      <span className="sr-only">Loading…</span>
      <HeaderSkeleton />
      {variant === "table" && (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-28 rounded-full" />
            ))}
          </div>
          <div className="mb-6 flex flex-wrap gap-2.5">
            <Skeleton className="h-10 w-72 max-w-full" />
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
          <Rows count={8} />
        </>
      )}
      {variant === "cards" && (
        <div className="grid gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="space-y-3 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <div className="flex gap-2">
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-32" />
              </div>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
              <div className="flex gap-2 border-t border-border/70 pt-4">
                <Skeleton className="h-9 w-24" />
                <Skeleton className="h-9 w-20" />
              </div>
            </div>
          ))}
        </div>
      )}
      {variant === "form" && (
        <div className="grid gap-10">
          <div className="space-y-4 rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-10 w-36" />
          </div>
          <Rows count={3} avatar={false} />
        </div>
      )}
      {variant === "list" && (
        <>
          <div className="mb-6 flex flex-wrap gap-2.5">
            <Skeleton className="h-10 w-72 max-w-full" />
            <Skeleton className="h-10 w-64 max-w-full" />
          </div>
          <Skeleton className="mb-2 h-3 w-20" />
          <Rows count={8} />
        </>
      )}
    </div>
  );
}
