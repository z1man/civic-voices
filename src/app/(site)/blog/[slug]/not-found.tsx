import Link from "next/link";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Unknown, unpublished or hidden posts (Next.js adds `noindex`). */
export default function BlogPostNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState
        level={1}
        size="lg"
        variant="plain"
        emoji="compass"
        tone="berry"
        title="This post isn't available"
        description="It may have been unpublished, or the link may have a typo."
        action={
          <Button asChild className="rounded-full">
            <Link href="/blog">Browse the blog</Link>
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
