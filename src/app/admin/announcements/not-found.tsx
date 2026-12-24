import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Announcement not found" icon={FileQuestion} tone="ink" />
      <EmptyState
        icon={FileQuestion}
        tone="ink"
        title="We couldn't find that announcement"
        description="It may have been deleted, or the link may have a typo."
        action={
          <Button asChild variant="outline">
            <Link href="/admin/announcements">Back to announcements</Link>
          </Button>
        }
      />
    </>
  );
}
