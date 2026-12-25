import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading the calendar">
      <div className="mb-8 flex items-center gap-5 border-b border-border/80 pb-8">
        <Skeleton className="size-16 shrink-0 rounded-2xl" />
        <div className="space-y-3">
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-4 w-72 max-w-[60vw]" />
        </div>
      </div>
      <Skeleton className="mb-5 h-9 w-80 max-w-full" />
      <Skeleton className="mb-6 h-9 w-96 max-w-full rounded-full" />
      <Skeleton className="hidden h-[36rem] w-full rounded-xl md:block" />
      <div className="space-y-4 md:hidden">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
