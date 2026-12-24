import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, PenLine } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getSetting } from "@/lib/settings";
import { parsePage, plural } from "@/lib/text";
import { NoAccess } from "@/modules/admin/components/no-access";
import { StaffPostList } from "@/modules/announcements/components/staff-list";
import { STAFF_VIEWS, type StaffView } from "@/modules/announcements/constants";
import { runAnnouncementDispatch } from "@/modules/announcements/dispatch";
import { listStaffAnnouncements } from "@/modules/announcements/queries";
import { isBannerOf } from "@/modules/announcements/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Announcements" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/announcements")!;

const VIEWS: Record<StaffView, { label: string; hint: string; empty: { title: string; description: string } }> = {
  published: {
    label: "Published",
    hint: "Readers can see these right now. Counts leave out the person who wrote the post.",
    empty: { title: "Nothing is live right now", description: "Published announcements appear here with how many people have read them." },
  },
  scheduled: {
    label: "Scheduled",
    hint: "These go live by themselves, the next one first.",
    empty: { title: "Nothing is scheduled", description: "Write an announcement ahead of time and choose “At a set time”. It goes live by itself." },
  },
  drafts: {
    label: "Drafts",
    hint: "Only student leaders and the advisor can see drafts.",
    empty: { title: "No drafts", description: "Save an announcement as a draft to finish it later, or to have someone check it first." },
  },
  archived: {
    label: "Archived",
    hint: "Taken down, or past their end date. Readers can't see them.",
    empty: { title: "Nothing archived", description: "Announcements you take down, and ones that have ended, are kept here." },
  },
};

function parseView(value: string | string[] | undefined): StaffView {
  return STAFF_VIEWS.find((view) => view === value) ?? "published";
}

export default async function AnnouncementsAdminPage({ searchParams }: PageProps<"/admin/announcements">) {
  const [viewer, params] = await Promise.all([requireUser(), searchParams]);
  if (!can(viewer, "announcements.publish")) return <NoAccess item={nav} />;
  const now = new Date();
  await runAnnouncementDispatch(now);
  const view = parseView(params.view);
  const [list, banner] = await Promise.all([listStaffAnnouncements(viewer, { view, page: parsePage(params.page), now }), getSetting("announcement")]);
  const { items, counts } = list;
  const copy = VIEWS[view];
  const bannerPost = items.find((post) => post.phase === "live" && isBannerOf(banner, post.slug));

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Official news from the club: for everyone, for members, or for leaders only. Each one notifies its readers once."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/news" target="_blank">
                Public news page
                <ArrowUpRight aria-hidden data-icon="inline-end" />
                <span className="sr-only">(opens in a new tab)</span>
              </Link>
            </Button>
            <Button asChild>
              <Link href="/admin/announcements/new">
                <PenLine aria-hidden data-icon="inline-start" />
                New announcement
              </Link>
            </Button>
          </>
        }
      />

      <FilterChips
        label="Announcements by status"
        className="mb-6"
        chips={STAFF_VIEWS.map((id) => ({
          label: VIEWS[id].label,
          href: id === "published" ? "/admin/announcements" : `/admin/announcements?view=${id}`,
          active: id === view,
          count: counts[id],
        }))}
      />

      <section aria-labelledby="staff-list-title">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            <h2 id="staff-list-title" className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
              {copy.label}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{copy.hint}</p>
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {plural(counts[view], "announcement")}
          </p>
        </div>
        {items.length > 0 ? (
          <div className="grid gap-6">
            <StaffPostList posts={items} now={now} bannerId={bannerPost?.id ?? null} label={`${copy.label} announcements`} />
            <PaginationLinks
              page={list.page}
              totalPages={list.totalPages}
              basePath="/admin/announcements"
              query={{ view: view === "published" ? undefined : view }}
              label="Announcement pages"
            />
          </div>
        ) : (
          <EmptyState
            icon={view === "scheduled" ? CalendarClock : PenLine}
            tone="coral"
            level={3}
            title={copy.empty.title}
            description={copy.empty.description}
            action={
              view === "archived" ? undefined : (
                <Button asChild>
                  <Link href="/admin/announcements/new">New announcement</Link>
                </Button>
              )
            }
          />
        )}
      </section>
    </>
  );
}
