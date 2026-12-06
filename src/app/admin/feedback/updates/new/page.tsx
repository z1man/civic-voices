import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { UpdateForm } from "@/modules/feedback/components/update-form";
import { listLinkableFeedback } from "@/modules/feedback/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "New update · Feedback" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/feedback")!;

export default async function NewUpdatePage({ searchParams }: PageProps<"/admin/feedback/updates/new">) {
  const viewer = await requireUser();
  if (!can(viewer, "feedback.manage")) return <NoAccess item={nav} />;
  const raw = (await searchParams).items;
  const items = (typeof raw === "string" ? raw.split(",") : [])
    .filter((value) => /^\d{1,10}$/.test(value.trim()))
    .map((value) => Number(value.trim()))
    .slice(0, 20);
  const linkable = await listLinkableFeedback(viewer);
  return (
    <>
      <PageHeader
        title="New update"
        description="Saved as a draft. Publish it from the Updates list when it's ready."
        emoji="megaphone"
        tone="teal"
        size="compact"
        breadcrumb={[{ label: "Feedback", href: "/admin/feedback" }, { label: "Updates", href: "/admin/feedback/updates" }, { label: "New" }]}
      />
      <div className="max-w-3xl">
        <UpdateForm initial={{ title: "", body: "", kind: "fixed", items }} linkable={linkable} />
      </div>
    </>
  );
}
