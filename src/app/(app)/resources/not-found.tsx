import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      size="lg"
      level={1}
      emoji="books"
      tone="leaf"
      title="We can't find that resource"
      description="It may have been removed or archived, or it's still waiting for approval."
      action={
        <Button asChild size="lg">
          <Link href="/resources">Go to the library</Link>
        </Button>
      }
      secondaryAction={
        <Button asChild variant="ghost" size="lg">
          <Link href="/resources/shared">See what you shared</Link>
        </Button>
      }
    />
  );
}
