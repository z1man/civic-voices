import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { ResourceForm } from "@/modules/resources/components/resource-form";
import { ShareGuide } from "@/modules/resources/components/share-guide";
import { SharingNotice } from "@/modules/resources/components/sharing-notice";

export const metadata: Metadata = { title: "Share a resource · Resources" };

export default async function Page() {
  const user = await requireUser();
  return (
    <>
      <PageHeader
        size="compact"
        title="Share a resource"
        description="Pass on something that helped you learn. A club leader or the advisor looks at everything before members see it."
        emoji="books"
        tone="leaf"
        breadcrumb={[{ label: "Resources", href: "/resources" }, { label: "Share a resource" }]}
      />
      <SharingNotice user={user} />
      {can(user, "content.post") ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="min-w-0">
            <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
              <ResourceForm mode="share" needsApproval cancelHref="/resources" draftKey={`resource-draft:${user.id}`} />
            </div>
            {can(user, "resources.manage") && (
              <p className="mt-4 text-sm text-muted-foreground">
                Adding something for the club rather than from you?{" "}
                <Link href="/admin/resources/new" className="font-medium text-primary underline underline-offset-4">Add a club pick</Link>
              </p>
            )}
          </div>
          <aside aria-label="How sharing works" className="lg:sticky lg:top-20">
            <ShareGuide />
          </aside>
        </div>
      ) : (
        <EmptyState
          emoji="open-book"
          tone="leaf"
          title="The library is open to you"
          description="You can search it, open everything, and save what you like."
          action={
            <Button asChild size="lg">
              <Link href="/resources">Browse the library</Link>
            </Button>
          }
        />
      )}
    </>
  );
}
