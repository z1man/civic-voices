import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="This listing isn't available" description="It may have been archived, or the link is mistyped." emoji="handshake" tone="leaf" />
      <EmptyState
        emoji="compass"
        tone="leaf"
        title="Let's find another way to help"
        description="Opportunities are re-checked every semester, and listings that close are archived."
        action={
          <Button asChild size="lg">
            <Link href="/volunteer">
              <ArrowLeft aria-hidden data-icon="inline-start" />
              Browse opportunities
            </Link>
          </Button>
        }
      />
    </>
  );
}
