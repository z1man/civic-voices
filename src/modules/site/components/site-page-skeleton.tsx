import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";

/** Loading state for public pages: header band + content blocks, announced politely. */
export function SitePageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in duration-300 fade-in">
      <span className="sr-only">Loading…</span>
      <div className="border-b border-border/70">
        <Container className="flex items-center gap-5 pt-12 pb-12 sm:pt-16 sm:pb-14">
          <Skeleton className="size-16 shrink-0 rounded-2xl sm:size-20" />
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-80 max-w-[80%]" />
            <Skeleton className="h-4 w-[28rem] max-w-[90%]" />
          </div>
        </Container>
      </div>
      <Container className="grid grid-cols-1 gap-5 py-14 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
            <Skeleton className="size-11 rounded-xl" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        ))}
        <div className="space-y-3 md:col-span-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </Container>
    </div>
  );
}
