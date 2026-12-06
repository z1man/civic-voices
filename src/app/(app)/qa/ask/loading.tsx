import { PageHeader } from "@/components/shared/page-header";
import { QaFormSkeleton } from "@/modules/qa/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the question form">
      <PageHeader size="compact" title="Ask a question" description="Getting the form ready…" emoji="red-question-mark" tone="sky" />
      <QaFormSkeleton />
    </div>
  );
}
