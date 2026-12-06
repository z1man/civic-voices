import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Not found" description="That feedback or update doesn't exist — it may have been deleted." icon={SearchX} tone="berry" />
      <EmptyState
        icon={SearchX}
        title="Nothing here"
        description="Check the number, or go back to the inbox."
        action={<Button asChild size="lg"><Link href="/admin/feedback">Back to feedback</Link></Button>}
      />
    </>
  );
}
