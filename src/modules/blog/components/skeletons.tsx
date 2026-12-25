import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8">
      <Skeleton className="h-40 w-full rounded-none" />
      <div className="space-y-3 p-5 sm:p-6">
        <Skeleton className="h-4 w-20 rounded-full" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="mt-4 h-3 w-1/2" />
      </div>
    </div>
  );
}

/** /blog while loading: header band, topic chips, featured story, grid. */
export function BlogIndexSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in duration-300 fade-in">
      <span className="sr-only">Loading the blog…</span>
      <div className="border-b border-border/70">
        <Container className="flex items-center gap-5 pt-12 pb-12 sm:pt-16 sm:pb-14">
          <Skeleton className="size-16 shrink-0 rounded-2xl sm:size-20" />
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-10 w-96 max-w-[85%]" />
            <Skeleton className="h-4 w-[30rem] max-w-[90%]" />
          </div>
        </Container>
      </div>
      <Container className="py-12 sm:py-16">
        <div className="mb-8 flex gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-28 rounded-full" />
          ))}
        </div>
        <div className="grid overflow-hidden rounded-3xl bg-card shadow-xs ring-1 ring-foreground/8 md:grid-cols-2">
          <Skeleton className="h-56 rounded-none sm:h-72 md:h-[22rem]" />
          <div className="space-y-4 p-6 sm:p-8 lg:p-10">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-10 w-5/6" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </Container>
    </div>
  );
}

/** "More from the club" while it streams in under a post. */
export function MorePostsSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="border-t border-border/70 bg-muted/30">
      <span className="sr-only">Loading more posts…</span>
      <Container className="py-14 sm:py-20">
        <div className="mb-10 space-y-3 sm:mb-12">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-72 max-w-[80%]" />
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </Container>
    </div>
  );
}

/** Blog Studio / review pages while loading (inside the app and admin shells). */
export function StudioSkeleton({ editor = false }: { editor?: boolean }) {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in duration-300 fade-in">
      <span className="sr-only">Loading…</span>
      <div className="mb-8 flex items-center gap-5 border-b border-border/80 pb-8 sm:mb-10">
        <Skeleton className="size-14 shrink-0 rounded-2xl sm:size-16" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-72 max-w-[70%]" />
          <Skeleton className="h-4 w-96 max-w-[85%]" />
        </div>
      </div>
      {editor ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="space-y-5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
          <div className="space-y-5">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        </div>
      ) : (
        <>
          <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="size-11 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
