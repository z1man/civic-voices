import { Skeleton } from "@/components/ui/skeleton";

function Busy({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in duration-300 fade-in">
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

function HeaderSkeleton({ tabs = false, compact = false }: { tabs?: boolean; compact?: boolean }) {
  return (
    <>
      {compact && <Skeleton className="mb-4 h-4 w-44" />}
      <div className={compact || !tabs ? "mb-8 flex items-center gap-5 border-b border-border/80 pb-8" : "mb-5 flex items-center gap-5"}>
        <Skeleton className={compact ? "size-12 rounded-2xl" : "size-14 rounded-2xl sm:size-16"} />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-8 w-64 max-w-[70%]" />
          <Skeleton className="h-4 w-96 max-w-[90%]" />
        </div>
      </div>
      {tabs && (
        <div className="mb-8 flex gap-6 border-b border-border/80 pb-3">
          {["w-14", "w-12", "w-24"].map((width) => <Skeleton key={width} className={`h-4 ${width}`} />)}
        </div>
      )}
    </>
  );
}

function CardSkeleton() {
  return (
    <div className="space-y-3 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <div className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-lg" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-4 w-32" />
    </div>
  );
}

function CardGrid({ count }: { count: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, index) => <CardSkeleton key={index} />)}
    </div>
  );
}

export function LibrarySkeleton() {
  return (
    <Busy>
      <HeaderSkeleton tabs />
      <Skeleton className="h-10 w-full" />
      <div className="mt-3 flex gap-1.5 overflow-hidden">
        {Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="h-9 w-28 shrink-0 rounded-full" />)}
      </div>
      <div className="mt-8">
        <CardGrid count={6} />
      </div>
    </Busy>
  );
}

export function ListSkeleton() {
  return (
    <Busy>
      <HeaderSkeleton tabs />
      <Skeleton className="mb-4 h-4 w-32" />
      <CardGrid count={3} />
    </Busy>
  );
}

export function ResourceSkeleton() {
  return (
    <Busy>
      <HeaderSkeleton compact />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4 rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="hidden h-64 rounded-xl lg:block" />
      </div>
    </Busy>
  );
}

export function CollectionSkeleton() {
  return (
    <Busy>
      <HeaderSkeleton compact />
      <div className="space-y-3">
        {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-28 w-full rounded-xl" />)}
      </div>
    </Busy>
  );
}

export function FormSkeleton() {
  return (
    <Busy>
      <HeaderSkeleton compact />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-6 rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
          {["h-20", "h-11", "h-11", "h-24"].map((height, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className={`w-full ${height}`} />
            </div>
          ))}
        </div>
        <Skeleton className="hidden h-72 rounded-xl lg:block" />
      </div>
    </Busy>
  );
}
