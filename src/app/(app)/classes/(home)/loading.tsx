import { PageHeader } from "@/components/shared/page-header";
import { HomeSkeleton } from "@/modules/classes/student/components/skeletons";
import { APP_NAV } from "@/modules/registry";

const nav = APP_NAV.find((item) => item.href === "/classes")!;

export default function Loading() {
  return (
    <>
      <PageHeader title={nav.label} description={nav.description} emoji={nav.emoji} tone={nav.tone} />
      <HomeSkeleton />
    </>
  );
}
