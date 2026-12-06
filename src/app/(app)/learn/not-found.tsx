import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return <EmptyState title="This chapter isn’t available" level={1} emoji="open-book" size="lg" variant="card"
    description="It may still be a draft, or its address may have changed. Your saved learning is safe."
    action={<Button asChild><Link href="/learn">Back to the course library</Link></Button>} />;
}
