import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Unknown (or paused) member — rendered inside the members shell. */
export default function ProfileNotFound() {
  return (
    <EmptyState
      size="lg"
      level={1}
      emoji="thinking-face"
      tone="sky"
      title="We couldn't find that member"
      description="Check the spelling of the username — or they may no longer be in the club."
      action={
        <Button asChild>
          <Link href="/hub">
            <ArrowLeft aria-hidden data-icon="inline-start" />
            Back to My Hub
          </Link>
        </Button>
      }
    />
  );
}
