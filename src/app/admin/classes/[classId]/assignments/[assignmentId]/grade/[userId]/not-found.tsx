import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      size="lg"
      level={1}
      icon={SearchX}
      tone="grape"
      title="There's no work here to grade"
      description="The assignment may have been deleted, or the student left the class. If they rejoin, their work comes back."
      action={
        <Button asChild>
          <Link href="/admin/classes">Your classes</Link>
        </Button>
      }
    />
  );
}
