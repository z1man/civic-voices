import { CODE_SLOT_SIZE } from "@/components/shared/code-slots";
import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Loading states for the events pages: the shape of the page, announced once. */
function Loading({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" className={cn("animate-in duration-300 fade-in", className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

function HeaderLines({ tabs = false }: { tabs?: boolean }) {
  return (
    <>
      <div className="mb-6 flex items-center gap-5">
        <Skeleton className="size-14 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-8 w-72 max-w-[80%]" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>
      {tabs && (
        <div className="mb-8 flex gap-4 border-b border-border/80 pb-3">
          {[20, 14, 16].map((width) => (
            <Skeleton key={width} className="h-5" style={{ width: `${width * 4}px` }} />
          ))}
        </div>
      )}
    </>
  );
}

function Rows({ count = 4 }: { count?: number }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-16 w-12 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EventsSkeleton() {
  return (
    <Loading label="Loading events…">
      <HeaderLines tabs />
      <div className="flex flex-col gap-6 rounded-2xl bg-card p-7 shadow-sm ring-1 ring-foreground/8 sm:flex-row">
        <Skeleton className="h-32 w-24 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-4">
          <Skeleton className="h-6 w-48 rounded-full" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
      <div className="mt-12 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Skeleton className="h-6 w-40" />
          <Rows />
        </div>
        <div className="space-y-4 lg:col-span-4">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    </Loading>
  );
}

export function EventSkeleton() {
  return (
    <Loading label="Loading the event…">
      <HeaderLines />
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-xl lg:order-last lg:col-span-4" />
        <div className="space-y-4 lg:col-span-8">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="mt-6 h-28 rounded-xl" />
        </div>
      </div>
    </Loading>
  );
}

export function IdeasSkeleton() {
  return (
    <Loading label="Loading ideas…">
      <HeaderLines tabs />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex gap-2">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-9 w-28 rounded-full" />
            ))}
          </div>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-36 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl lg:col-span-4" />
      </div>
    </Loading>
  );
}

export function CheckInSkeleton() {
  return (
    <Loading label="Loading check-in…">
      <HeaderLines />
      <div className="mx-auto mt-8 grid max-w-2xl gap-6">
        <Skeleton className="h-12 rounded-xl" />
        <div className="grid justify-items-center gap-5 rounded-2xl bg-card px-5 py-10 shadow-sm ring-1 ring-foreground/8">
          <Skeleton className="h-4 w-28" />
          <div className="flex gap-1.5 sm:gap-2">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <Skeleton key={index} className={cn(CODE_SLOT_SIZE, "rounded-lg")} />
            ))}
          </div>
          <Skeleton className="h-11 w-44 rounded-md" />
        </div>
      </div>
    </Loading>
  );
}

export function StaffListSkeleton() {
  return (
    <Loading label="Loading events…">
      <HeaderLines />
      <div className="mb-5 flex gap-2">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-9 w-28 rounded-full" />
        ))}
      </div>
      <Rows count={5} />
    </Loading>
  );
}

/** Only the tab's content: the event's header and tabs stay in place while it loads. `header` for the new-event page. */
export function StaffTabSkeleton({ header = false }: { header?: boolean }) {
  return (
    <Loading label="Loading…">
      {header && <HeaderLines />}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
        <div className="space-y-4 lg:col-span-4">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      </div>
    </Loading>
  );
}

export function PublicEventsSkeleton() {
  return (
    <Loading label="Loading events…">
      <div className="border-b border-border/70">
        <Container className="pt-12 pb-12 sm:pt-16 sm:pb-14">
          <HeaderLines />
        </Container>
      </div>
      <Container className="grid gap-5 py-12 sm:grid-cols-2 sm:py-16 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-80 rounded-2xl" />
        ))}
      </Container>
    </Loading>
  );
}
