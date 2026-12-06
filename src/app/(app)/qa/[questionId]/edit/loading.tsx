import { PageHeader } from "@/components/shared/page-header";
import { QaFormSkeleton } from "@/modules/qa/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading your question">
      <PageHeader size="compact" title="Edit your question" description="Loading your words…" emoji="pencil" tone="sky" />
      <QaFormSkeleton />
    </div>
  );
}
