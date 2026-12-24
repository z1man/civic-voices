import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { ResourceForm } from "@/modules/resources/components/resource-form";
import { ShareGuide } from "@/modules/resources/components/share-guide";
import { SharingNotice } from "@/modules/resources/components/sharing-notice";
import { STATUS_LABELS } from "@/modules/resources/constants";
import { getOwnResource } from "@/modules/resources/queries";

export const metadata: Metadata = { title: "Edit your resource · Resources" };

export default async function Page({ params }: PageProps<"/resources/[id]/edit">) {
  const user = await requireUser();
  const item = await getOwnResource(user, (await params).id);
  if (!item) notFound();
  const href = `/resources/${item.id}`;
  return (
    <>
      <PageHeader
        size="compact"
        title="Edit your resource"
        emoji="pencil"
        tone="leaf"
        breadcrumb={[{ label: "Resources", href: "/resources" }, { label: item.title, href }, { label: "Edit" }]}
        actions={<StatusBadge status={item.status} label={STATUS_LABELS[item.status]} />}
      />
      <SharingNotice user={user} />
      {can(user, "content.post") && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="min-w-0">
            {item.status === "published" && (
              <p role="note" className="mb-4 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink ring-1 ring-sun/40">
                <RotateCcw aria-hidden className="mt-0.5 size-4 shrink-0" />
                Every change is checked again, so this leaves the library until it&apos;s approved. Saves and helpful marks are kept.
              </p>
            )}
            <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
              <ResourceForm
                mode="edit"
                id={item.id}
                version={item.version}
                needsApproval
                cancelHref={href}
                initial={{
                  format: item.url ? "link" : "page",
                  kind: item.kind,
                  topic: item.topic,
                  title: item.title,
                  description: item.description,
                  audience: item.audience,
                  url: item.url ?? "",
                  body: item.body,
                }}
              />
            </div>
          </div>
          <aside aria-label="How sharing works" className="lg:sticky lg:top-20">
            <ShareGuide />
          </aside>
        </div>
      )}
    </>
  );
}
