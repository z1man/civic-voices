import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader eyebrow="Writing Lab" title="This draft isn't available" description="Drafts are private to the person who writes them." emoji="memo" tone="berry" size="compact" />
      <EmptyState
        emoji="thinking-face"
        tone="berry"
        title="We couldn't find that draft"
        description="It may have been deleted, or the link belongs to someone else's desk. To read a draft that a member shared, go to Give feedback."
        action={
          <Button asChild size="lg">
            <Link href="/writing">Go to my desk</Link>
          </Button>
        }
        secondaryAction={
          <Button asChild size="lg" variant="outline">
            <Link href="/writing/review">Give feedback</Link>
          </Button>
        }
      />
    </>
  );
}
