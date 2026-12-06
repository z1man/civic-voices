import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <>
      <PageHeader title="Quiz studio" description="Preparing the question bank." emoji="clipboard" tone="sky" />
      <div aria-hidden className="space-y-4">
        <Skeleton className="h-36 rounded-xl motion-reduce:animate-none" />
        <Skeleton className="h-72 rounded-xl motion-reduce:animate-none" />
      </div>
    </>
  );
}
