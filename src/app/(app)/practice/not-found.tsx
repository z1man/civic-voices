import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="This practice page is not available" emoji="compass" tone="sky" />
      <EmptyState title="Let's find another starting point" description="The quiz may be unpublished, or this practice run may not belong to your account."
        action={<Button asChild><Link href="/practice">Back to practice</Link></Button>} />
    </>
  );
}
