import { ReaderSkeleton } from "@/modules/writing/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Opening the draft">
      <ReaderSkeleton />
    </div>
  );
}
