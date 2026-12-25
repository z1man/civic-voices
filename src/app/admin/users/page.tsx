import type { Metadata } from "next";
import Link from "next/link";
import { Hourglass, Ticket } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { listUsers } from "@/lib/auth/admin";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { MemberFilterBar } from "@/modules/admin/components/members/member-filters";
import { MemberList } from "@/modules/admin/components/members/member-list";
import { NoAccess } from "@/modules/admin/components/no-access";
import { getMemberSummary } from "@/modules/admin/queries";
import {
  hasMemberFilters,
  MEMBER_PAGE_SIZE,
  memberFilterQuery,
  parseMemberFilters,
  plural,
  toQueryString,
  type MemberFilters,
} from "@/modules/admin/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Members" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/users")!;

function viewHref(filters: MemberFilters, view: Partial<MemberFilters>): string {
  const next: MemberFilters = { q: filters.q, sort: filters.sort, page: 1, ...view };
  return `/admin/users${toQueryString(memberFilterQuery(next))}`;
}

function isView(filters: MemberFilters, view: Partial<Pick<MemberFilters, "role" | "consent" | "status">>): boolean {
  return filters.role === view.role && filters.consent === view.consent && filters.status === view.status;
}

export default async function MembersPage({ searchParams }: PageProps<"/admin/users">) {
  const viewer = await requireUser();
  if (!can(viewer, "users.manage")) return <NoAccess item={nav} />;

  const filters = parseMemberFilters(await searchParams);
  const [{ users, total }, summary] = await Promise.all([
    listUsers(viewer, {
      q: filters.q || undefined,
      role: filters.role,
      consentStatus: filters.consent,
      banned: filters.status ? filters.status === "paused" : undefined,
      sort: filters.sort,
      limit: MEMBER_PAGE_SIZE,
      offset: (filters.page - 1) * MEMBER_PAGE_SIZE,
    }),
    getMemberSummary(viewer),
  ]);
  const now = new Date();
  const totalPages = Math.max(1, Math.ceil(total / MEMBER_PAGE_SIZE));
  const filtered = hasMemberFilters(filters);
  const firstShown = (filters.page - 1) * MEMBER_PAGE_SIZE + 1;
  const lastShown = firstShown + users.length - 1;

  return (
    <>
      <PageHeader
        title="Members"
        description="Everyone in Civic Voices. Confirm parent consent, change roles, reset passwords, or pause an account."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <Button asChild>
            <Link href="/admin/invites">
              <Ticket aria-hidden data-icon="inline-start" />
              Invite members
            </Link>
          </Button>
        }
      />

      {summary.consentPending > 0 && filters.consent !== "pending" && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl bg-sun-soft px-4 py-3.5 ring-1 ring-sun/50 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5 text-sm text-foreground">
            <Hourglass aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
            <span>
              <strong className="font-semibold">{plural(summary.consentPending, "member is", "members are")} waiting for parent consent.</strong>{" "}
              They can read and learn, but can&apos;t post until you confirm it.
            </span>
          </p>
          <Button asChild size="sm" variant="outline" className="shrink-0 bg-card">
            <Link href={viewHref(filters, { consent: "pending" })}>Review them</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-4">
        <FilterChips
          label="Quick views"
          chips={[
            { label: "Everyone", href: viewHref(filters, {}), active: isView(filters, {}), count: summary.total },
            {
              label: "Waiting for consent",
              href: viewHref(filters, { consent: "pending" }),
              active: isView(filters, { consent: "pending" }),
              count: summary.consentPending,
              attention: true,
            },
            {
              label: "Student leaders",
              href: viewHref(filters, { role: "leader" }),
              active: isView(filters, { role: "leader" }),
              count: summary.byRole.leader,
            },
            { label: "Guests", href: viewHref(filters, { role: "guest" }), active: isView(filters, { role: "guest" }), count: summary.byRole.guest },
            { label: "Paused", href: viewHref(filters, { status: "paused" }), active: isView(filters, { status: "paused" }), count: summary.paused },
          ]}
        />
        <MemberFilterBar filters={filters} />
      </div>

      <section aria-labelledby="members-results" className="mt-6">
        <h2 id="members-results" className="sr-only">
          Member list
        </h2>
        <p aria-live="polite" className="mb-3 text-sm text-muted-foreground">
          {total === 0
            ? filtered
              ? "No members match these filters."
              : "No members yet."
            : users.length === 0
              ? `There ${totalPages === 1 ? "is only 1 page" : `are only ${totalPages} pages`} of results.`
              : total <= MEMBER_PAGE_SIZE
                ? `Showing ${plural(total, "member")}${filtered ? (total === 1 ? " that matches" : " that match") : ""}.`
                : `Showing ${firstShown}–${lastShown} of ${plural(total, "member")}.`}
        </p>

        {users.length > 0 ? (
          <MemberList users={users} viewerId={viewer.id} now={now} />
        ) : total > 0 ? (
          <EmptyState
            size="sm"
            emoji="busts"
            title="Nothing on this page"
            description="The list got shorter since this page was opened."
            action={
              <Button asChild variant="outline">
                <Link href={viewHref(filters, { role: filters.role, consent: filters.consent, status: filters.status })}>Go to the first page</Link>
              </Button>
            }
          />
        ) : filtered ? (
          <EmptyState
            emoji="busts"
            tone="grape"
            title="No one matches"
            description="Try a different name or username, or clear the filters to see everyone."
            action={
              <Button asChild variant="outline">
                <Link href="/admin/users">Clear filters</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            emoji="ticket"
            tone="sun"
            title="No members yet"
            description="Members join with an invite code. Create one, print the card, and hand it to a student."
            action={
              <Button asChild>
                <Link href="/admin/invites">Create an invite</Link>
              </Button>
            }
          />
        )}

        <PaginationLinks
          page={filters.page}
          totalPages={totalPages}
          basePath="/admin/users"
          query={memberFilterQuery(filters)}
          label="Member list pages"
          className="mt-6"
        />
      </section>
    </>
  );
}
