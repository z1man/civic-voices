import { Skeleton } from "@/components/ui/skeleton";
import { PANEL } from "./bits";

/** Placeholders with the shape of the class pages. The class header stays put, so these only cover the content. */

function Rows({ count }: { count: number }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full max-sm:hidden" />
        </div>
      ))}
    </div>
  );
}

function Hero() {
  return (
    <div className="flex flex-col gap-5 rounded-2xl bg-card p-6 shadow-sm ring-1 ring-foreground/8 sm:flex-row sm:items-center">
      <div className="flex flex-1 gap-5">
        <Skeleton className="h-24 w-16 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-6 w-36 rounded-full" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-md sm:w-60" />
    </div>
  );
}

function Side({ blocks = 2 }: { blocks?: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: blocks }, (_, index) => (
        <div key={index} className={`${PANEL} space-y-3`}>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

const Busy = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div aria-busy="true" className="space-y-8">
    <span role="status" className="sr-only">
      {label}
    </span>
    {children}
  </div>
);

export function ListSkeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <Busy label={label}>
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Rows count={rows} />
      </div>
    </Busy>
  );
}

export function OverviewSkeleton() {
  return (
    <Busy label="Loading the class">
      <Hero />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-28" />
          <Rows count={3} />
        </div>
        <Side />
      </div>
    </Busy>
  );
}

/** A single session, assignment or handout. */
export function DetailSkeleton({ label, hero = false }: { label: string; hero?: boolean }) {
  return (
    <Busy label={label}>
      <div className="flex items-center gap-4">
        <Skeleton className="size-12 rounded-2xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-2/3" />
        </div>
      </div>
      {hero && <Hero />}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className={`${PANEL} space-y-3`}>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Side />
      </div>
    </Busy>
  );
}

export function HomeSkeleton() {
  return (
    <Busy label="Loading your classes">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-36" />
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((item) => (
              <div key={item} className={`${PANEL} space-y-4`}>
                <div className="flex gap-3.5">
                  <Skeleton className="size-12 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <Side />
      </div>
    </Busy>
  );
}
