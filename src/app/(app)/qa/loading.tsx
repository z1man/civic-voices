import { PageHeader } from "@/components/shared/page-header";
import { QaListSkeleton } from "@/modules/qa/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading questions">
      <PageHeader
        eyebrow={"Q&A"}
        title="Curious minds, kind answers"
        description="Gathering the latest questions…"
        emoji="red-question-mark"
        tone="sky"
      />
      <QaListSkeleton />
    </div>
  );
}
