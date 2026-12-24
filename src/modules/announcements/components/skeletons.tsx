import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

function HeaderSkeleton({ breadcrumb = false }: { breadcrumb?: boolean }) {
  return (
    <div className="mb-8 border-b border-border/80 pb-6 sm:mb-10 sm:pb-8">
      {breadcrumb && <Skeleton className="mb-4 h-4 w-56 max-w-[70%]" />}
      <div className="flex items-center gap-5">
        <Skeleton className="size-14 shrink-0 rounded-2xl sm:size-16" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-9 w-80 max-w-[80%]" />
          <Skeleton className="h-4 w-[28rem] max-w-[95%]" />
        </div>
      </div>
    </div>
  );
}

function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {range(rows).map((row) => (
        <div key={row} className="flex items-start gap-4 px-5 py-4">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Loading({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-in duration-300 fade-in">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** /announcements: header, filter chips, a pinned card and rows. */
export function NoticeBoardSkeleton() {
  return (
    <Loading label="Loading announcements…">
      <HeaderSkeleton />
      <div className="mb-8 flex gap-2">
        {range(4).map((chip) => (
          <Skeleton key={chip} className="h-9 w-24 rounded-full" />
        ))}
      </div>
      <Skeleton className="mb-5 h-7 w-28" />
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="mt-10 mb-5 h-7 w-28" />
      <RowsSkeleton />
    </Loading>
  );
}

/** One announcement, for members and staff. */
export function NoticeSkeleton() {
  return (
    <Loading label="Loading the announcement…">
      <HeaderSkeleton breadcrumb />
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="space-y-3 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-8">
          {["w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map((width, index) => (
            <Skeleton key={index} className={`h-4 ${width}`} />
          ))}
        </div>
        <div className="space-y-5">
          {range(3).map((item) => (
            <div key={item} className="space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-36" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** /admin/announcements */
export function StaffListSkeleton() {
  return (
    <Loading label="Loading announcements…">
      <HeaderSkeleton />
      <div className="mb-6 flex gap-2">
        {range(4).map((chip) => (
          <Skeleton key={chip} className="h-9 w-28 rounded-full" />
        ))}
      </div>
      <RowsSkeleton rows={5} />
    </Loading>
  );
}

/** The editor: form cards on the left, plan and preview on the right. */
export function EditorSkeleton() {
  return (
    <Loading label="Loading the editor…">
      <HeaderSkeleton breadcrumb />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-6">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    </Loading>
  );
}

/** /news: header band, lead story, rows. */
export function NewsSkeleton() {
  return (
    <Loading label="Loading the news…">
      <div className="border-b border-border/70">
        <Container className="flex items-center gap-5 pt-12 pb-12 sm:pt-16 sm:pb-14">
          <Skeleton className="size-16 shrink-0 rounded-2xl sm:size-20" />
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-11 w-96 max-w-[90%]" />
            <Skeleton className="h-4 w-[30rem] max-w-[95%]" />
          </div>
        </Container>
      </div>
      <Container className="py-12 sm:py-16">
        <div className="grid overflow-hidden rounded-3xl bg-card shadow-xs ring-1 ring-foreground/8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <Skeleton className="h-44 rounded-none md:h-72" />
          <div className="space-y-4 p-6 sm:p-8">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-9 w-5/6" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        <div className="mt-6">
          <RowsSkeleton rows={3} />
        </div>
      </Container>
    </Loading>
  );
}
