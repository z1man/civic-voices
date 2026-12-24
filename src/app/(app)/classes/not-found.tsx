import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** A class that doesn't exist, or one this account isn't part of: the page never says which. */
export default function NotFound() {
  return (
    <EmptyState
      size="lg"
      level={1}
      emoji="school"
      tone="grape"
      title="We can't find that class"
      description="It may have moved, or it's only for people in it. If your teacher gave you a code, you can join with that."
      action={
        <Button asChild size="lg">
          <Link href="/classes">Your classes</Link>
        </Button>
      }
      secondaryAction={
        <Button asChild size="lg" variant="outline">
          <Link href="/classes/join">Join with a code</Link>
        </Button>
      }
    />
  );
}
