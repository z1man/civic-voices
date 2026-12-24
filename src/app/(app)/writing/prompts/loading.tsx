import { PromptsHeader } from "@/modules/writing/components/page-headers";
import { PromptsSkeleton } from "@/modules/writing/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the prompts">
      <PromptsHeader />
      <PromptsSkeleton />
    </div>
  );
}
