import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-label="Searching">
      <div className="mb-8 flex items-center gap-4">
        <Skeleton className="size-12 rounded-2xl" />
        <div className="space-y-2.5">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-80 max-w-[60vw]" />
        </div>
      </div>
      <Skeleton className="mb-10 h-10 w-full max-w-2xl" />
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
