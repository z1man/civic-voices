import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Hourglass, ListChecks, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { ReviewCard } from "@/modules/volunteer/components/review-card";
import { getReviewCounts, getVolunteerAdminStats, listLogsForReview, parseReviewView, type ReviewView } from "@/modules/volunteer/queries";
import { formatHours, hoursLabel, schoolYearLabel } from "@/modules/volunteer/service";

export const metadata: Metadata = { title: "Volunteer hours" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/volunteer")!;

const VIEWS: { view: ReviewView; label: string }[] = [
  { view: "pending", label: "Waiting for review" },
  { view: "approved", label: "Approved" },
  { view: "rejected", label: "Not approved" },
  { view: "all", label: "All" },
];

const EMPTY: Record<ReviewView, { title: string; description: string; emoji: string }> = {
  pending: {
    title: "All caught up",
    description: "When a member logs service hours, the entry waits here for your review. You'll get a notification.",
    emoji: "sparkles",
  },
  approved: { title: "No approved hours yet", description: "Entries you approve are listed here, newest first.", emoji: "check-mark" },
  rejected: { title: "Nothing sent back", description: "Entries you don't approve are kept here with the note you wrote to the member.", emoji: "thumbs-up" },
  all: { title: "No hours logged yet", description: "Members log hours from the Volunteer page after they serve.", emoji: "seedling" },
};

function href(view: ReviewView) {
  return view === "pending" ? "/admin/volunteer" : `/admin/volunteer?view=${view}`;
}

export default async function VolunteerReviewPage({ searchParams }: PageProps<"/admin/volunteer">) {
  const viewer = await requireUser();
  if (!can(viewer, "volunteer.approve")) return <NoAccess item={nav} />;
  const query = await searchParams;
  const view = parseReviewView(query.view);
  const requested = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Number(query.page) : 1;
  const [queue, counts, stats] = await Promise.all([
    listLogsForReview(viewer, { view, page: requested }),
    getReviewCounts(viewer),
    getVolunteerAdminStats(viewer),
  ]);
  const empty = EMPTY[view];

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Review the service hours members log. Approved hours earn XP and appear on each member's printable service record. Logs are private to the member and admins."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/volunteer/opportunities">
              <ListChecks aria-hidden data-icon="inline-start" />
              Opportunities
            </Link>
          </Button>
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Waiting for review"
          value={counts.pending}
          icon={Hourglass}
          tone="sun"
          href={href("pending")}
          hint={counts.pending ? `${hoursLabel(counts.pendingHours)} in total` : "All caught up"}
        />
        <StatCard
          label="Approved this school year"
          value={formatHours(stats.approvedHoursThisYear)}
          icon={CircleCheck}
          tone="leaf"
          href={href("approved")}
          hint={`${schoolYearLabel(stats.schoolYear).replace(" school year", "")} · ${hoursLabel(stats.approvedHours)} all time`}
        />
        <StatCard label="Members serving" value={stats.members} icon={Users} tone="sky" hint="With at least one approved entry" />
        <StatCard
          label="Listed opportunities"
          value={stats.activeListings}
          emoji="handshake"
          tone="teal"
          href="/admin/volunteer/opportunities"
          hint={stats.archivedListings ? `${stats.archivedListings} archived` : "Verified listings members see"}
        />
      </div>

      <FilterChips
        label="Entries"
        className="mb-5"
        chips={VIEWS.map((option) => ({
          label: option.label,
          href: href(option.view),
          active: view === option.view,
          count: counts[option.view],
          attention: option.view === "pending",
        }))}
      />

      <p aria-live="polite" className="sr-only">
        {`${queue.total} ${queue.total === 1 ? "entry" : "entries"}`}
      </p>
      {queue.items.length ? (
        <div className="grid gap-4">
          {view === "pending" && <p className="text-sm text-muted-foreground">Oldest first. Check the date, organization and hours, then approve or send it back with a note.</p>}
          {queue.items.map((log) => (
            <ReviewCard key={log.id} log={log} viewerId={viewer.id} />
          ))}
          <PaginationLinks
            page={queue.page}
            totalPages={queue.totalPages}
            basePath="/admin/volunteer"
            query={{ view: view === "pending" ? undefined : view }}
            className="mt-2"
          />
        </div>
      ) : (
        <EmptyState emoji={empty.emoji} tone="leaf" title={empty.title} description={empty.description} />
      )}
    </>
  );
}
