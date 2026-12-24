import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Something inside the class that was removed, or never existed. The class header and tabs stay in place. */
export default function NotFound() {
  return (
    <EmptyState
      level={1}
      emoji="compass"
      tone="grape"
      title="That isn't here anymore"
      description="Your teacher may have removed or replaced it. The tabs above have everything that's in this class now."
      action={
        <Button asChild size="lg" variant="outline">
          <Link href="/classes">All your classes</Link>
        </Button>
      }
    />
  );
}