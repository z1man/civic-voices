import { Skeleton } from "@/components/ui/skeleton";

function CardSkeleton() {
  return (
    <div className="flex gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/8 sm:p-5">
      <Skeleton className="hidden h-[5.25rem] w-[4.5rem] shrink-0 rounded-xl sm:block" />
      <div className="min-w-0 flex-1 space-y-2.5">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <div className="flex gap-1.5 pt-1">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
        <Skeleton className="h-4 w-48" />
      </div>
    </div>
  );
}

export function QaListSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-3">
        <Skeleton className="h-10 w-full rounded-md" />
        <div className="flex gap-1.5">
          {[16, 28, 24, 18].map((width) => <Skeleton key={width} className="h-9 rounded-full" style={{ width: `${width * 0.25}rem` }} />)}
        </div>
        <div className="flex gap-1.5 overflow-hidden">
          {[22, 24, 26, 22, 30, 24].map((width, index) => <Skeleton key={index} className="h-8 shrink-0 rounded-full" style={{ width: `${width * 0.25}rem` }} />)}
        </div>
        <Skeleton className="mt-2 h-4 w-40" />
        <div className="grid gap-3 pt-1">
          {[1, 2, 3, 4].map((item) => <CardSkeleton key={item} />)}
        </div>
      </div>
      <div className="hidden space-y-4 lg:block">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
    </div>
  );
}

export function QaQuestionSkeleton() {
  return (
    <div aria-hidden className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-4">
        <div className="space-y-3 rounded-xl bg-card p-5 ring-1 ring-foreground/8">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="mt-6 h-7 w-32" />
        {[1, 2].map((item) => (
          <div key={item} className="space-y-3 rounded-xl bg-card p-5 ring-1 ring-foreground/8">
            <div className="flex items-center gap-2">
              <Skeleton className="size-7 rounded-full" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="hidden space-y-4 lg:block">
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </div>
  );
}

export function QaFormSkeleton() {
  return (
    <div aria-hidden className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-6 rounded-xl bg-card p-5 ring-1 ring-foreground/8 sm:p-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-11 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
        <div className="flex flex-wrap gap-2">
          {[24, 26, 22, 30, 20, 26, 20].map((width, index) => <Skeleton key={index} className="h-10 rounded-full" style={{ width: `${width * 0.25}rem` }} />)}
        </div>
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
      <Skeleton className="hidden h-80 rounded-xl lg:block" />
    </div>
  );
}
