import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="This feedback isn't available" description="Feedback is private to the member who sent it and the club team." icon={LockKeyhole} tone="berry" />
      <EmptyState
        icon={LockKeyhole}
        title="We couldn't find that conversation"
        description="It may have been removed, or it belongs to someone else."
        action={<Button asChild size="lg"><Link href="/feedback">Back to my feedback</Link></Button>}
      />
    </>
  );
}
