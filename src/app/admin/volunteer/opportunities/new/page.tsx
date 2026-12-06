import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { OpportunityForm } from "@/modules/volunteer/components/opportunity-form";

export const metadata: Metadata = { title: "Add an opportunity" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/volunteer")!;

export default async function NewOpportunityPage() {
  const viewer = await requireUser();
  if (!can(viewer, "volunteer.approve")) return <NoAccess item={nav} />;
  return (
    <>
      <PageHeader
        size="compact"
        title="Add an opportunity"
        description="Only list what you confirmed on the organization's own website. Members see it right away."
        emoji={nav.emoji}
        tone={nav.tone}
        breadcrumb={[
          { label: "Volunteer hours", href: "/admin/volunteer" },
          { label: "Opportunities", href: "/admin/volunteer/opportunities" },
          { label: "Add" },
        ]}
      />
      <div className="max-w-3xl rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
        <OpportunityForm defaultVerifiedAt={formatClub(new Date(), "yyyy-MM")} />
      </div>
    </>
  );
}
