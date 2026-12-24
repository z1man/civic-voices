import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function EventNotFound() {
  return (
    <EmptyState
      level={1}
      size="lg"
      variant="plain"
      emoji="calendar"
      tone="sun"
      title="This event isn't available"
      description="The link may have a typo, or the organizers took the event down."
      action={
        <Button asChild size="lg">
          <Link href="/hub/events">See all events</Link>
        </Button>
      }
    />
  );
}
