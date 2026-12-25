import { Skeleton } from "@/components/ui/skeleton";

const CARD = "rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8";

function CardGridSkeleton({ count, className }: { count: number; className: string }) {
  return (
    <div className={`grid gap-4 ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`${CARD} space-y-3`}>
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-8 w-32" />
        </div>
      ))}
    </div>
  );
}

/** Search, kinds of writing, then the cards. */
export function PromptsSkeleton() {
  return (
    <div aria-hidden>
      <div className="mb-10 grid gap-3">
        <Skeleton className="h-10 w-full max-w-xl" />
        <div className="flex gap-1.5 overflow-hidden">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-28 shrink-0 rounded-full" />
          ))}
        </div>
      </div>
      <CardGridSkeleton count={6} className="md:grid-cols-2 xl:grid-cols-3" />
    </div>
  );
}

export function ReviewListSkeleton() {
  return (
    <div aria-hidden className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
      <CardGridSkeleton count={4} className="md:grid-cols-2" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

/** Six kinds of writing, a title and a goal. */
export function NewDraftSkeleton() {
  return (
    <div aria-hidden className="max-w-3xl">
      <Skeleton className="mb-3 h-4 w-40" />
      <div className="grid gap-2.5 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-[5.75rem] w-full rounded-xl" />
        ))}
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="mt-6 h-10 w-32" />
    </div>
  );
}

export function DeskSkeleton() {
  return (
    <div aria-hidden className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-8">
      <div className="space-y-4">
        <Skeleton className="h-7 w-40" />
        <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-4">
              <Skeleton className="size-12 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={`${CARD} space-y-3`}>
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-9 w-36" />
      </div>
    </div>
  );
}

/** Same shape as the editor, so nothing jumps when the text arrives. */
export function EditorSkeleton() {
  return (
    <div aria-hidden>
      <div className="mb-6 border-b border-border/80 pb-5">
        <Skeleton className="mb-4 h-4 w-40" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-12 rounded-2xl" />
          <Skeleton className="h-7 w-72 max-w-[70%]" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-[52svh] w-full rounded-xl" />
        </div>
        <div className="hidden space-y-4 lg:block">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function ReaderSkeleton() {
  return (
    <div aria-hidden>
      <div className="mb-8 border-b border-border/80 pb-6">
        <Skeleton className="mb-4 h-4 w-56" />
        <Skeleton className="h-8 w-96 max-w-[80%]" />
        <Skeleton className="mt-4 h-6 w-64" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className={`${CARD} space-y-3 sm:p-8`}>
          {["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map((width, index) => (
            <Skeleton key={index} className={`h-4 ${width}`} />
          ))}
        </div>
        <div className={`${CARD} space-y-3`}>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    </div>
  );
}
