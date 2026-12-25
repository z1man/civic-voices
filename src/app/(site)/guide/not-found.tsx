import Link from "next/link";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Old or mistyped links into the user guide. */
export default function GuideNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState
        level={1}
        size="lg"
        variant="plain"
        emoji="compass"
        title="This page of the guide isn't here"
        description="The guide may have changed since you got this link. Open the guide, and search for what you want to do."
        action={
          <Button asChild className="rounded-full">
            <Link href="/guide">Open the user guide</Link>
          </Button>
        }
        secondaryAction={
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/">Go to the home page</Link>
          </Button>
        }
      />
    </Container>
  );
}
