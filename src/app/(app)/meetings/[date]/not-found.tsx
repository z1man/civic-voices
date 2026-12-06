import Link from "next/link";
import { CalendarSearch } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="No meeting that day" description="The club doesn't have a meeting on that date." icon={CalendarSearch} tone="coral" />
      <EmptyState
        emoji="calendar"
        tone="coral"
        title="Let's find the right day"
        description="The link may be old, or the meeting may have moved. The full schedule has every date."
        action={
          <Button asChild size="lg">
            <Link href="/meetings">See all meetings</Link>
          </Button>
        }
      />
    </>
  );
}
