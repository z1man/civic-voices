import { CODE_SLOT_SIZE } from "@/components/shared/code-slots";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading check-in">
      <PageHeader size="compact" title="Check in" description="Getting check-in ready…" emoji="ticket" tone="sun" />
      <div className="mx-auto grid max-w-2xl gap-6">
        <Skeleton className="h-12 rounded-xl" />
        <div className="grid justify-items-center gap-5 rounded-2xl bg-card px-5 py-10 shadow-sm ring-1 ring-foreground/8">
          <Skeleton className="h-4 w-28" />
          <div className="flex gap-1.5 sm:gap-2">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Skeleton key={item} className={cn(CODE_SLOT_SIZE, "rounded-lg")} />
            ))}
          </div>
          <Skeleton className="h-11 w-44 rounded-md" />
        </div>
      </div>
    </div>
  );
}
