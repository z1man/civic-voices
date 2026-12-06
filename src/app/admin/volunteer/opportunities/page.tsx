import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Pencil, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Emoji } from "@/components/shared/emoji";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { CategoryPill, Pill } from "@/modules/volunteer/components/badges";
import { ListingArchiveButton } from "@/modules/volunteer/components/listing-archive-button";
import { CATEGORY_META } from "@/modules/volunteer/constants";
import { listOpportunitiesForStaff, parseListingView, type ListingView } from "@/modules/volunteer/queries";
import { formatHours, formatVerified } from "@/modules/volunteer/service";

export const metadata: Metadata = { title: "Volunteer opportunities" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/volunteer")!;

const VIEWS: { view: ListingView; label: string }[] = [
  { view: "active", label: "Listed" },
  { view: "archived", label: "Archived" },
  { view: "all", label: "All" },
];

export default async function OpportunitiesManagerPage({ searchParams }: PageProps<"/admin/volunteer/opportunities">) {
  const viewer = await requireUser();
  if (!can(viewer, "volunteer.approve")) return <NoAccess item={nav} />;
  const query = await searchParams;
  const view = parseListingView(query.view);
  const { items, counts } = await listOpportunitiesForStaff(viewer, { view });

  return (
    <>
      <PageHeader
        title="Opportunities"
        description="The verified listings members browse. Listings from content/volunteer/opportunities.json update when the file is re-verified — unless you edit them here, which keeps your version."
        emoji={nav.emoji}
        tone={nav.tone}
        breadcrumb={[{ label: "Volunteer hours", href: "/admin/volunteer" }, { label: "Opportunities" }]}
        actions={
          <Button asChild>
            <Link href="/admin/volunteer/opportunities/new">
              <Plus aria-hidden data-icon="inline-start" />
              Add opportunity
            </Link>
          </Button>
        }
      />

      <FilterChips
        label="Listings"
        className="mb-5"
        chips={VIEWS.map((option) => ({
          label: option.label,
          href: option.view === "active" ? "/admin/volunteer/opportunities" : `/admin/volunteer/opportunities?view=${option.view}`,
          active: view === option.view,
          count: counts[option.view],
        }))}
      />

      <p aria-live="polite" className="sr-only">{`${items.length} ${items.length === 1 ? "listing" : "listings"}`}</p>
      {items.length ? (
        <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          {items.map((listing) => {
            const meta = CATEGORY_META[listing.category];
            return (
              <li key={listing.id} className={cn("flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-5", !listing.active && "bg-muted/30")}>
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tone(meta.tone).softBg, !listing.active && "opacity-60")}>
                    <Emoji name={meta.emoji} size={28} decorative />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{listing.org}</p>
                    <h2 className="mt-0.5 leading-snug font-semibold">
                      <Link
                        href={`/admin/volunteer/opportunities/${listing.id}`}
                        className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {listing.title}
                      </Link>
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <CategoryPill category={listing.category} />
                      <Pill tone={listing.source === "content" ? "sky" : "grape"}>{listing.source === "content" ? "Content file" : "Added by staff"}</Pill>
                      {listing.source === "content" && listing.editedAt && <Pill tone="sun">Edited here</Pill>}
                      {!listing.active && <Pill tone="coral">Archived</Pill>}
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <BadgeCheck aria-hidden className="size-3.5" />
                        Verified {formatVerified(listing.verifiedAt)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        · {listing.logCount} {listing.logCount === 1 ? "entry" : "entries"}
                        {listing.approvedHours > 0 ? ` · ${formatHours(listing.approvedHours)} h approved` : ""}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                  {listing.active && (
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/volunteer/${listing.id}`}>
                        <ArrowUpRight aria-hidden data-icon="inline-start" />
                        View<span className="sr-only"> {listing.title} as members see it</span>
                      </Link>
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/volunteer/opportunities/${listing.id}`}>
                      <Pencil aria-hidden data-icon="inline-start" />
                      Edit<span className="sr-only"> {listing.title}</span>
                    </Link>
                  </Button>
                  <ListingArchiveButton id={listing.id} title={listing.title} active={listing.active} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          emoji="compass"
          tone="leaf"
          title={view === "archived" ? "Nothing archived" : "No listings yet"}
          description={
            view === "archived"
              ? "Archived listings are hidden from members but keep their logged hours. Restore one any time."
              : "Run the seed to load the verified listings, or add one yourself."
          }
          action={
            view === "archived" ? undefined : (
              <Button asChild>
                <Link href="/admin/volunteer/opportunities/new">
                  <Plus aria-hidden data-icon="inline-start" />
                  Add opportunity
                </Link>
              </Button>
            )
          }
        />
      )}
    </>
  );
}
