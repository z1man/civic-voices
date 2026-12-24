import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { CollectionForm } from "@/modules/resources/components/collection-form";

export const metadata: Metadata = { title: "New collection" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

export default async function Page() {
  const viewer = await requireUser();
  if (!can(viewer, "resources.manage")) return <NoAccess item={nav} />;
  return (
    <>
      <PageHeader
        size="compact"
        title="New collection"
        description="A short reading list for one goal. It stays a draft until you add resources and publish it."
        emoji={nav.emoji}
        tone={nav.tone}
        breadcrumb={[{ label: "Resources", href: "/admin/resources" }, { label: "Collections", href: "/admin/resources/collections" }, { label: "New" }]}
      />
      <div className="max-w-3xl rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
        <CollectionForm />
      </div>
    </>
  );
}
