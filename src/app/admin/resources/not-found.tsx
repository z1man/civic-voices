import Link from "next/link";
import { LibraryBig } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      size="lg"
      level={1}
      icon={LibraryBig}
      tone="leaf"
      title="That isn't in the library anymore"
      description="The person who shared it may have deleted it, or the link is wrong."
      action={
        <Button asChild>
          <Link href="/admin/resources">All resources</Link>
        </Button>
      }
      secondaryAction={
        <Button asChild variant="ghost">
          <Link href="/admin/resources/collections">Collections</Link>
        </Button>
      }
    />
  );
}
