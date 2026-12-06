import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { Pill } from "@/modules/volunteer/components/badges";
import { ListingArchiveButton } from "@/modules/volunteer/components/listing-archive-button";
import { OpportunityForm } from "@/modules/volunteer/components/opportunity-form";
import { CATEGORY_META } from "@/modules/volunteer/constants";
import { getOpportunityForStaff } from "@/modules/volunteer/queries";
import { formatHours } from "@/modules/volunteer/service";

export const metadata: Metadata = { title: "Edit opportunity" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/volunteer")!;

export default async function EditOpportunityPage({ params }: PageProps<"/admin/volunteer/opportunities/[id]">) {
  const viewer = await requireUser();
  if (!can(viewer, "volunteer.approve")) return <NoAccess item={nav} />;
  const { id } = await params;
  const listing = await getOpportunityForStaff(viewer, id);
  if (!listing) notFound();
  const meta = CATEGORY_META[listing.category];

  return (
    <>
      <PageHeader
        size="compact"
        eyebrow={listing.org}
        title={listing.title}
        emoji={meta.emoji}
        tone={meta.tone}
        breadcrumb={[
          { label: "Volunteer hours", href: "/admin/volunteer" },
          { label: "Opportunities", href: "/admin/volunteer/opportunities" },
          { label: listing.title },
        ]}
        actions={
          <>
            {listing.active && (
              <Button asChild variant="outline">
                <Link href={`/volunteer/${listing.id}`}>
                  <ArrowUpRight aria-hidden data-icon="inline-start" />
                  View as members see it
                </Link>
              </Button>
            )}
            <ListingArchiveButton id={listing.id} title={listing.title} active={listing.active} size="default" />
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Pill tone={listing.source === "content" ? "sky" : "grape"}>{listing.source === "content" ? "Content file" : "Added by staff"}</Pill>
          {!listing.active && <Pill tone="coral">Archived</Pill>}
          <span>
            {listing.logCount} {listing.logCount === 1 ? "entry" : "entries"} logged
            {listing.approvedHours > 0 ? ` · ${formatHours(listing.approvedHours)} approved hours` : ""}
          </span>
          {listing.editedAt && (
            <span>
              · Edited {listing.editedByName ? `by ${listing.editedByName} ` : ""}
              <RelativeTime date={listing.editedAt} />
            </span>
          )}
        </div>
      </PageHeader>

      {listing.source === "content" && (
        <p className="mb-6 max-w-3xl rounded-xl bg-sky-soft/70 px-4 py-3 text-sm text-foreground ring-1 ring-sky/30">
          This listing comes from <code className="font-mono text-[0.8125rem]">content/volunteer/opportunities.json</code> (id{" "}
          <code className="font-mono text-[0.8125rem]">{listing.id}</code>).{" "}
          {listing.editedAt
            ? "You've changed it here, so future content updates won't overwrite your version."
            : "If you save changes here, future content updates will leave your version alone."}
        </p>
      )}

      <div className="max-w-3xl rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
        <OpportunityForm
          key={listing.updatedAt.toISOString()}
          defaultVerifiedAt={formatClub(new Date(), "yyyy-MM")}
          initial={{
            id: listing.id,
            org: listing.org,
            title: listing.title,
            description: listing.description,
            category: listing.category,
            ageRequirement: listing.ageRequirement,
            minAge: listing.minAge,
            maxAge: listing.maxAge,
            withAdultUnder: listing.withAdultUnder,
            location: listing.location,
            url: listing.url,
            verifiedAt: listing.verifiedAt,
            notes: listing.notes,
          }}
        />
      </div>
    </>
  );
}
