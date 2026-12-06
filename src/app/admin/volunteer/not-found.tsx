import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Not found" description="That volunteer listing doesn't exist." emoji="handshake" tone="leaf" />
      <EmptyState
        icon={SearchX}
        tone="leaf"
        title="We couldn't find that listing"
        description="Check the link, or pick it from the opportunities list."
        action={
          <Button asChild size="lg">
            <Link href="/admin/volunteer/opportunities">
              <ArrowLeft aria-hidden data-icon="inline-start" />
              All opportunities
            </Link>
          </Button>
        }
      />
    </>
  );
}
