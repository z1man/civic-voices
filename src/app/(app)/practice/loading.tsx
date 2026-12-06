import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <PageHeader title="Practice" description="Getting your next questions ready." emoji="bullseye" tone="sky" />
      <div aria-hidden className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-56 rounded-2xl motion-reduce:animate-none" />)}
      </div>
    </>
  );
}
