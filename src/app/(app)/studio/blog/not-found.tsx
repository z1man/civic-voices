import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="This post isn't available" description="Drafts are private to their writer." icon={LockKeyhole} tone="ink" />
      <EmptyState
        icon={LockKeyhole}
        tone="ink"
        title="We couldn't open that post"
        description="It may have been deleted, or it belongs to someone else. Reviewers read submitted posts in the admin console."
        action={
          <Button asChild size="lg">
            <Link href="/studio/blog">Back to Blog Studio</Link>
          </Button>
        }
      />
    </>
  );
}
