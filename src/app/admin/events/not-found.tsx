import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function StaffEventNotFound() {
  return (
    <EmptyState
      level={1}
      size="lg"
      variant="plain"
      emoji="calendar"
      tone="sun"
      title="We couldn't find that event"
      description="The draft may have been deleted, or the link has a typo."
      action={
        <Button asChild>
          <Link href="/admin/events">All events</Link>
        </Button>
      }
    />
  );
}
