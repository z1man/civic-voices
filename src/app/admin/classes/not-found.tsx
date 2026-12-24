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
      title="That class isn't here"
      description="It may have been deleted, or it's taught by someone else. Leaders can open the classes they teach; the advisor can open every class."
      action={
        <Button asChild>
          <Link href="/admin/classes">Your classes</Link>
        </Button>
      }
    />
  );
}
