import Link from "next/link";
import { CalendarSearch } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="No meeting that day" description="There's no meeting on that date — it may have been a deleted special meeting." icon={CalendarSearch} tone="coral" />
      <EmptyState
        icon={CalendarSearch}
        tone="coral"
        title="Nothing scheduled here"
        description="Pick a meeting from the term overview, or add a special meeting for this date."
        action={
          <Button asChild size="lg">
            <Link href="/admin/meetings">Back to meetings</Link>
          </Button>
        }
      />
    </>
  );
}
