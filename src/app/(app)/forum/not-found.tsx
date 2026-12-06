import Link from "next/link";
import { MessageSquareDashed } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader
        title="This discussion isn't available"
        description="It may have been removed, may still be waiting for approval, or the link may be mistyped."
        icon={MessageSquareDashed}
        tone="teal"
        breadcrumb={[{ label: "Forum", href: "/forum" }, { label: "Not found" }]}
      />
      <EmptyState
        emoji="compass"
        title="Let's find you another conversation"
        description="Browse the categories or search for a topic you care about."
        action={
          <Button asChild size="lg">
            <Link href="/forum">Back to the forum</Link>
          </Button>
        }
        secondaryAction={
          <Button asChild variant="ghost" size="lg">
            <Link href="/forum/search">Search the forum</Link>
          </Button>
        }
      />
    </>
  );
}
