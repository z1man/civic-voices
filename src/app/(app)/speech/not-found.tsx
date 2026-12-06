import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return <>
    <PageHeader title="This speech isn't available" description="Private practice stays private." icon={LockKeyhole} tone="coral" />
    <EmptyState icon={LockKeyhole} title="Your invitation may no longer be active"
      description="The speech may have been removed, may need approval, or may not have been shared with you."
      action={<Button asChild size="lg"><Link href="/speech">Back to Speech Studio</Link></Button>} />
  </>;
}
