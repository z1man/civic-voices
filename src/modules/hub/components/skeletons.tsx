import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Loading skeletons for the hub routes (`loading.tsx`). Announced once via the wrapper. */

function Loading({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className={cn("animate-in fade-in duration-300", className)}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

function HeaderSkeleton({ hero = false }: { hero?: boolean }) {
  return (
    <div aria-hidden className="mb-8 flex items-center gap-5 border-b border-border/80 pb-8 sm:mb-10">
      <Skeleton className={cn("shrink-0 rounded-2xl", hero ? "size-16 sm:size-20" : "size-14 sm:size-16")} />
      <div className="flex-1 space-y-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className={cn("max-w-[75%]", hero ? "h-10 w-80" : "h-8 w-64")} />
        <Skeleton className="h-4 w-96 max-w-[85%]" />
      </div>
    </div>
  );
}

function CardSkeleton({ className, children }: { className?: string; children?: React.ReactNode }) {
  return <div className={cn("rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className)}>{children}</div>;
}

function RowsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SectionTitleSkeleton() {
  return (
    <div className="mb-5 space-y-2">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-6 w-56 max-w-[70%]" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton hero />
      <div aria-hidden className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <CardSkeleton key={i} className={cn("space-y-3", (i === 0 || i === 3) && "col-span-2 lg:col-span-1")}>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </CardSkeleton>
        ))}
      </div>
      <div aria-hidden className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
        <div className="space-y-12 lg:col-span-7">
          <div>
            <SectionTitleSkeleton />
            <CardSkeleton className="flex gap-5">
              <Skeleton className="h-24 w-16 rounded-xl" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-28 rounded-full" />
                <Skeleton className="h-7 w-56 max-w-full" />
                <Skeleton className="h-4 w-40" />
              </div>
            </CardSkeleton>
          </div>
          <div>
            <SectionTitleSkeleton />
            <RowsSkeleton rows={3} />
          </div>
        </div>
        <div className="space-y-12 lg:col-span-5">
          <div>
            <SectionTitleSkeleton />
            <CardSkeleton className="flex items-center gap-4">
              <Skeleton className="size-20 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </CardSkeleton>
          </div>
          <div>
            <SectionTitleSkeleton />
            <RowsSkeleton rows={2} />
          </div>
        </div>
      </div>
    </Loading>
  );
}

export function ListPageSkeleton({ rows = 6, toolbar = true }: { rows?: number; toolbar?: boolean }) {
  return (
    <Loading>
      <HeaderSkeleton />
      <div aria-hidden className="space-y-6">
        {toolbar && (
          <div className="flex items-center justify-between">
            <Skeleton className="h-10 w-44 rounded-lg" />
            <Skeleton className="h-8 w-36 rounded-md" />
          </div>
        )}
        <Skeleton className="h-3 w-20" />
        <RowsSkeleton rows={rows} />
      </div>
    </Loading>
  );
}

export function AchievementsSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div aria-hidden className="space-y-12">
        <CardSkeleton className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <Skeleton className="size-16 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-28" />
            </div>
          </div>
          <div className="flex-1 space-y-3">
            <Skeleton className="h-2.5 w-full rounded-full" />
            <Skeleton className="h-8 w-72 max-w-full rounded-full" />
          </div>
        </CardSkeleton>
        <div>
          <SectionTitleSkeleton />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <CardSkeleton key={i} className="flex gap-4 p-4">
                <Skeleton className="size-14 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </CardSkeleton>
            ))}
          </div>
        </div>
      </div>
    </Loading>
  );
}

export function SettingsSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div aria-hidden className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-12">
        <div className="space-y-12">
          <div>
            <SectionTitleSkeleton />
            <CardSkeleton className="space-y-6 p-6">
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-10 w-full max-w-md" />
              </div>
              <Skeleton className="h-64 w-full rounded-xl" />
            </CardSkeleton>
          </div>
          <div>
            <SectionTitleSkeleton />
            <CardSkeleton className="h-24" />
          </div>
        </div>
        <div className="space-y-6">
          <CardSkeleton className="h-72" />
          <CardSkeleton className="h-56" />
        </div>
      </div>
    </Loading>
  );
}

export function ProfileSkeleton() {
  return (
    <Loading>
      <HeaderSkeleton />
      <div aria-hidden className="space-y-12">
        <div>
          <SectionTitleSkeleton />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <CardSkeleton key={i} className="flex flex-col items-center gap-2">
                <Skeleton className="size-16 rounded-full" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-16" />
              </CardSkeleton>
            ))}
          </div>
        </div>
      </div>
    </Loading>
  );
}
