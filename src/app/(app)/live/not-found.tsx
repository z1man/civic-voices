import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function LiveNotFound() {
  return (
    <>
      <PageHeader title="Let's find your room" emoji="high-voltage" tone="grape" />
      <EmptyState title="This room isn't available" description="Check the PIN with your host, or reopen a room you've already joined from Live Quiz."
        action={<Button asChild size="lg"><Link href="/live">Find a room</Link></Button>} />
    </>
  );
}
