import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Post not found" description="Drafts stay private to their writers until they're submitted." icon={FileQuestion} tone="ink" />
      <EmptyState
        icon={FileQuestion}
        tone="ink"
        title="We couldn't find that post"
        description="It may have been deleted or withdrawn by its writer."
        action={
          <Button asChild variant="outline">
            <Link href="/admin/blog">Back to Blog review</Link>
          </Button>
        }
      />
    </>
  );
}
