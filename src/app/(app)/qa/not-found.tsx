import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader
        eyebrow={"Q&A"}
        title="This question isn't available"
        description="Questions are members-only, and new ones wait for a moderator before others can see them."
        emoji="red-question-mark"
        tone="sky"
        size="compact"
      />
      <EmptyState
        emoji="thinking-face"
        tone="sky"
        title="We couldn't find that question"
        description="It may have been deleted by its author, hidden by a moderator, or it's still awaiting approval."
        action={
          <Button asChild size="lg">
            <Link href="/qa">Back to Q&amp;A</Link>
          </Button>
        }
      />
    </>
  );
}
