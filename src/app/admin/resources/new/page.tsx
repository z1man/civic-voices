import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { publishesDirectly } from "@/modules/resources/access";
import { ResourceForm } from "@/modules/resources/components/resource-form";

export const metadata: Metadata = { title: "Add a club pick" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

export default async function Page() {
  const viewer = await requireUser();
  if (!can(viewer, "resources.manage")) return <NoAccess item={nav} />;
  const direct = publishesDirectly(viewer);
  return (
    <>
      <PageHeader
        size="compact"
        title="Add a club pick"
        description={
          direct
            ? "It goes into the library right away, without anyone's name on it."
            : "Another leader or the advisor approves it, then it joins the library without anyone's name on it."
        }
        emoji={nav.emoji}
        tone={nav.tone}
        breadcrumb={[{ label: "Resources", href: "/admin/resources" }, { label: "Add a club pick" }]}
      />
      <div className="max-w-3xl">
        <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
          <ResourceForm mode="staff" needsApproval={!direct} cancelHref="/admin/resources" draftKey={`resource-pick:${viewer.id}`} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Open the page before you add it: free, no account needed, and right for ages 11 to 17. Want your own name on it?{" "}
          <Link href="/resources/new" className="font-medium text-primary underline underline-offset-4">Share it as a member</Link>
        </p>
      </div>
    </>
  );
}
