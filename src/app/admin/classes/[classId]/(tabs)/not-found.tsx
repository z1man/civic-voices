import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      tone="grape"
      title="That isn't in this class"
      description="The session, assignment, material, or student you're looking for was removed or belongs to another class. Pick a tab above to carry on."
    />
  );
}
