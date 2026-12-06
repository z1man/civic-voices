import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { AiBadge, NoticePill } from "@/modules/feedback/components/badges";
import { UpdateControls } from "@/modules/feedback/components/update-controls";
import { UpdateForm } from "@/modules/feedback/components/update-form";
import { getUpdateForStaff, listLinkableFeedback } from "@/modules/feedback/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Edit update · Feedback" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/feedback")!;

export default async function EditUpdatePage({ params }: PageProps<"/admin/feedback/updates/[updateId]">) {
  const viewer = await requireUser();
  if (!can(viewer, "feedback.manage")) return <NoAccess item={nav} />;
  const { updateId } = await params;
  const [update, linkable] = await Promise.all([getUpdateForStaff(viewer, updateId), listLinkableFeedback(viewer)]);
  if (!update) notFound();
  const linked = new Set(update.items.map((item) => item.number));
  const options = [...update.items, ...linkable.filter((item) => !linked.has(item.number))];

  return (
    <>
      <PageHeader
        title="Edit update"
        description={update.status === "published" ? "This post is live. Saving updates it for members right away." : "Draft — only admins can see it."}
        emoji="megaphone"
        tone="teal"
        size="compact"
        breadcrumb={[{ label: "Feedback", href: "/admin/feedback" }, { label: "Updates", href: "/admin/feedback/updates" }, { label: "Edit" }]}
        actions={<UpdateControls id={update.id} status={update.status} linkedCount={update.linkedCount} afterDelete="/admin/feedback/updates" />}
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {update.status === "draft" ? <NoticePill tone="sun">Draft</NoticePill> : <NoticePill tone="leaf">Published</NoticePill>}
        {update.authorKind === "agent" && <AiBadge label="Drafted by the AI dev assistant" />}
      </div>
      <div className="max-w-3xl">
        <UpdateForm
          key={update.updatedAt.toISOString()}
          initial={{ id: update.id, title: update.title, body: update.body, kind: update.kind, items: update.items.map((item) => item.number) }}
          linkable={options}
        />
      </div>
    </>
  );
}
