import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return <EmptyState title="This course studio page isn’t available" description="The course or lesson may have moved, or you may not have permission to manage it."
    level={1} emoji="memo" size="lg" variant="card" action={<Button asChild><Link href="/admin/courses">Back to course studio</Link></Button>} />;
}
