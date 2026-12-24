import { EditorSkeleton } from "@/modules/writing/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Opening your draft">
      <EditorSkeleton />
    </div>
  );
}
