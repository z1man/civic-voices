import { RowsSkeleton, TabSkeleton } from "@/modules/classes/staff/components/skeletons";

export default function Loading() {
  return (
    <TabSkeleton>
      <RowsSkeleton avatar rows={8} />
    </TabSkeleton>
  );
}
