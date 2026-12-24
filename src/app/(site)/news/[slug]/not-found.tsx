import Link from "next/link";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Unknown, scheduled, expired, taken down or members-only posts all look the same (Next.js adds `noindex`). */
export default function NewsNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState
        level={1}
        size="lg"
        variant="plain"
        emoji="megaphone"
        tone="coral"
        title="This announcement isn't available"
        description="It may have ended, or the link may have a typo. The news page has everything that's current."
        action={
          <Button asChild className="rounded-full">
            <Link href="/news">See the latest news</Link>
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
