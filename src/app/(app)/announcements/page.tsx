import type { Metadata } from "next";
import Link from "next/link";
import { PenLine, Settings2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { parsePage, plural } from "@/lib/text";
import { NoticeList, PinnedNotices } from "@/modules/announcements/components/notice-list";
import { MarkAllReadButton } from "@/modules/announcements/components/read-tracking";
import { ANNOUNCEMENT_CATEGORIES, CATEGORY_META, type AnnouncementCategory } from "@/modules/announcements/constants";
import { runAnnouncementDispatch } from "@/modules/announcements/dispatch";
import { getNoticeBoard } from "@/modules/announcements/queries";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Announcements" };

const nav = APP_NAV.find((item) => item.href === "/announcements")!;

function parseCategory(value: string | string[] | undefined): AnnouncementCategory | null {
  return ANNOUNCEMENT_CATEGORIES.find((category) => category === value) ?? null;
}

export default async function AnnouncementsPage({ searchParams }: PageProps<"/announcements">) {
  const [viewer, params] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  await runAnnouncementDispatch(now);
  const category = parseCategory(params.category);
  const board = await getNoticeBoard(viewer, { category, page: parsePage(params.page), now });
  const isStaff = can(viewer, "announcements.publish");
  const inUse = ANNOUNCEMENT_CATEGORIES.flatMap((id) => {
    const count = board.categories.find((entry) => entry.category === id)?.count;
    return count ? [{ id, count }] : [];
  });
  const empty = board.pinned.length === 0 && board.latest.length === 0;

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Official news, reminders, and deadlines from the club. Everyone gets a notification when something new is posted."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <>
            {isStaff && (
              <>
                <Button asChild variant="ghost">
                  <Link href="/admin/announcements">
                    <Settings2 aria-hidden data-icon="inline-start" />
                    Manage
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/admin/announcements/new">
                    <PenLine aria-hidden data-icon="inline-start" />
                    New announcement
                  </Link>
                </Button>
              </>
            )}
            {board.unread > 0 && <MarkAllReadButton />}
          </>
        }
      />

      {board.total === 0 ? (
        <EmptyState
          size="lg"
          emoji="megaphone"
          tone="coral"
          title="Nothing on the notice board yet"
          description="When the club posts news, reminders, or deadlines, you'll find them here and get a notification."
          action={
            isStaff ? (
              <Button asChild>
                <Link href="/admin/announcements/new">Write the first announcement</Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/meetings">See the meeting schedule</Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {inUse.length > 1 ? (
              <FilterChips
                label="Filter announcements by category"
                chips={[
                  { label: "All", href: "/announcements", active: !category, count: board.total },
                  ...inUse.map(({ id, count }) => ({
                    label: CATEGORY_META[id].plural,
                    href: `/announcements?category=${id}`,
                    active: category === id,
                    count,
                  })),
                ]}
                className="min-w-0"
              />
            ) : (
              <span />
            )}
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {board.unread > 0 && (
                <>
                  <strong className="font-semibold text-foreground">{board.unread} unread</strong> of {plural(board.total, "announcement")}
                </>
              )}
              {board.unread > 0 && board.toConfirm > 0 && " · "}
              {board.toConfirm > 0 && `${board.toConfirm} to confirm`}
              {board.unread === 0 && board.toConfirm === 0 && "You're all caught up"}
            </p>
          </div>

          {empty ? (
            <EmptyState
              emoji={category ? CATEGORY_META[category].emoji : "megaphone"}
              tone={category ? CATEGORY_META[category].tone : "coral"}
              title={category ? `No ${CATEGORY_META[category].plural.toLowerCase()} right now` : "Nothing here right now"}
              description="Try another category, or read everything on the notice board."
              action={
                <Button asChild variant="outline">
                  <Link href="/announcements">Show all announcements</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-10">
              {board.pinned.length > 0 && (
                <Section id="pinned" title="Pinned">
                  <PinnedNotices notices={board.pinned} now={now} />
                </Section>
              )}
              {board.latest.length > 0 && (
                <Section id="latest" title={category ? CATEGORY_META[category].plural : "Latest"}>
                  <NoticeList notices={board.latest} now={now} label="Announcements, newest first" />
                </Section>
              )}
              <PaginationLinks
                page={board.page}
                totalPages={board.totalPages}
                basePath="/announcements"
                query={{ category: category ?? undefined }}
                label="Announcement pages"
              />
            </div>
          )}
        </>
      )}
    </>
  );
}
