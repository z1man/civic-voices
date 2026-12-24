import Link from "next/link";
import { Lock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** In place of a form that can't be used while the class is archived. */
export function ReadOnlyNotice({ back }: { back: string }) {
  return (
    <EmptyState
      size="sm"
      level={3}
      icon={Lock}
      tone="sun"
      title="Archived classes can't change"
      description="Reopen the class on the Overview tab first."
      action={
        <Button asChild variant="outline">
          <Link href={back}>Go back</Link>
        </Button>
      }
    />
  );
}
