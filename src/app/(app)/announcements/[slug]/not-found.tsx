import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Unknown, expired, taken down, or for someone else: all look the same, so nothing leaks. */
export default function AnnouncementNotFound() {
  return (
    <EmptyState
      level={1}
      size="lg"
      variant="plain"
      emoji="megaphone"
      tone="coral"
      title="This announcement isn't available"
      description="It may have ended or been taken down, or the link may have a typo."
      action={
        <Button asChild>
          <Link href="/announcements">See all announcements</Link>
        </Button>
      }
      secondaryAction={
        <Button asChild variant="outline">
          <Link href="/hub">Go to My Hub</Link>
        </Button>
      }
    />
  );
}
