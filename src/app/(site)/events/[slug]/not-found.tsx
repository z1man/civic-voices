import Link from "next/link";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Unknown, draft and members-only events (Next.js adds `noindex`). */
export default function PublicEventNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState
        level={1}
        size="lg"
        variant="plain"
        emoji="calendar"
        tone="sun"
        title="We couldn't find that event"
        description="The link may have a typo, or the event is for members only. Members can find it in their hub."
        action={
          <Button asChild className="rounded-full">
            <Link href="/events">See public events</Link>
          </Button>
        }
        secondaryAction={
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/hub/events">Open the members&apos; hub</Link>
          </Button>
        }
      />
    </Container>
  );
}
