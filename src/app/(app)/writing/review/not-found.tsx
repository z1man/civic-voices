import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader eyebrow="Writing Lab" title="This draft isn't shared right now" description="Writers can take a draft back whenever they like." emoji="speech-balloon" tone="berry" size="compact" />
      <EmptyState
        emoji="thinking-face"
        tone="berry"
        title="We couldn't open that draft"
        description="The writer may have taken it back or finished it, or a moderator is still reading it."
        action={
          <Button asChild size="lg">
            <Link href="/writing/review">Find another draft</Link>
          </Button>
        }
      />
    </>
  );
}
