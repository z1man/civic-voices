import type { Metadata } from "next";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { parsePage } from "@/lib/text";
import { NoAccess } from "@/modules/admin/components/no-access";
import { IdeaCard } from "@/modules/events/components/idea-card";
import { StaffEventsTabs } from "@/modules/events/components/staff/tabs";
import { IDEA_OUTCOME_META, STAFF_IDEA_FILTERS, type StaffIdeaFilter } from "@/modules/events/constants";
import { countIdeas, listIdeas } from "@/modules/events/queries";
import { parseStaffIdeaFilter, staffIdeasHref } from "@/modules/events/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Event ideas" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/events")!;

const EMPTY: Record<StaffIdeaFilter, { title: string; description: string }> = {
  open: { title: "No ideas to answer", description: "Members suggest events in the hub and vote for the ones they'd go to. New ideas show up here." },
  planned: { title: "Nothing planned from an idea yet", description: "Choose “Plan this event” on an idea to start a draft from it. Its author gets a notification." },
  declined: { title: "No ideas turned down", description: "When an idea doesn't work out this time, your answer to its author is kept here." },
  hidden: { title: "No hidden ideas", description: "Ideas that a moderator hides or doesn't approve are kept here, so they can be put back." },
};

export default async function StaffIdeasPage({ searchParams }: PageProps<"/admin/events/ideas">) {
  const viewer = await requireUser();
  if (!can(viewer, "events.manage")) return <NoAccess item={nav} />;
  const query = await searchParams;
  const filter = parseStaffIdeaFilter(query.show);
  const [{ ideas, counts, page, totalPages }, totals] = await Promise.all([
    listIdeas(viewer, { filter, page: parsePage(query.page), staff: true }),
    countIdeas(),
  ]);
  // "Hidden" is only offered when there is something in it (or while it's open).
  const filters = STAFF_IDEA_FILTERS.filter((option) => option !== "hidden" || counts.hidden > 0 || filter === "hidden");

  return (
    <>
      <PageHeader
        title="Event ideas"
        description="What members would like to do. Plan the ones you can, and tell people kindly when it doesn't work out."
        emoji="light-bulb"
        tone={nav.tone}
        rule={false}
        className="mb-4 sm:mb-5"
      />
      <StaffEventsTabs ideas={totals} />
      <FilterChips
        label="Which ideas"
        className="mb-5"
        chips={filters.map((option) => ({
          label: option === "hidden" ? "Hidden" : IDEA_OUTCOME_META[option].label,
          href: staffIdeasHref(option),
          active: option === filter,
          count: counts[option],
          attention: option === "open" && totals.pending > 0,
        }))}
      />
      {ideas.length > 0 ? (
        <>
          <h2 className="sr-only">Ideas</h2>
          <ul className="grid max-w-4xl gap-4">
            {ideas.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} canVote={false} staff />
            ))}
          </ul>
          <PaginationLinks page={page} totalPages={totalPages} href={(target) => staffIdeasHref(filter, target)} label="Pages of ideas" className="mt-6 max-w-4xl" />
        </>
      ) : (
        <EmptyState emoji="light-bulb" tone="sun" {...EMPTY[filter]} />
      )}
    </>
  );
}
