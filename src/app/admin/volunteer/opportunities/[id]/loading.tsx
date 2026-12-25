import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading listing">
      <div className="mb-8 border-b border-border/80 pb-6">
        <Skeleton className="mb-4 h-4 w-72" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-7 w-1/2" />
          </div>
        </div>
      </div>
      <div className="max-w-3xl space-y-5 rounded-xl bg-card p-7 ring-1 ring-foreground/8">
        <div className="grid gap-5 sm:grid-cols-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-24" />
        <Skeleton className="h-16" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-16" />
      </div>
    </div>
  );
}
