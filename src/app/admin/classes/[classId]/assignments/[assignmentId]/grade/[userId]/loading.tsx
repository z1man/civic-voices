import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="@container animate-in duration-300 fade-in">
      <span role="status" className="sr-only">
        Loading the work…
      </span>
      <div className="mb-6 space-y-4 border-b border-border/80 pb-5">
        <Skeleton className="h-4 w-72 max-w-full" />
        <div className="flex items-center gap-3.5">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-56" />
          </div>
        </div>
      </div>
      <div className="grid items-start gap-6 @3xl:grid-cols-12">
        <Skeleton className="h-96 rounded-xl @3xl:col-span-7" />
        <Skeleton className="h-80 rounded-xl @3xl:col-span-5" />
      </div>
    </div>
  );
}
