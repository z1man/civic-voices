import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ShareButton } from "@/components/shared/share-button";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { AnnouncementBody } from "@/modules/announcements/components/announcement-body";
import { AudienceBadge, CategoryBadge, ConfirmationBadge, PinnedBadge } from "@/modules/announcements/components/badges";
import { ConfirmPanel } from "@/modules/announcements/components/confirm-panel";
import { MarkRead } from "@/modules/announcements/components/read-tracking";
import { AUDIENCE_META, CATEGORY_META } from "@/modules/announcements/constants";
import { runAnnouncementDispatch } from "@/modules/announcements/dispatch";
import { getNotice, type Neighbour } from "@/modules/announcements/queries";
import { announcementPath, dayLabel, momentLabel, newsPath, textMark } from "@/modules/announcements/service";

/** Shared by the metadata and the page (the session user is the same object for the whole request). */
const loadNotice = cache((viewer: SessionUser, slug: string) => getNotice(viewer, slug));

export async function generateMetadata({ params }: PageProps<"/announcements/[slug]">): Promise<Metadata> {
  const [viewer, { slug }] = await Promise.all([requireUser(), params]);
  const notice = await loadNotice(viewer, slug);
  return { title: notice ? notice.title : "Announcement not found" };
}

function NeighbourLink({ notice, direction, now }: { notice: Neighbour; direction: "newer" | "older"; now: Date }) {
  const newer = direction === "newer";
  return (
    <Link
      href={announcementPath(notice.slug)}
      className={cn(
        "group flex min-w-0 flex-col gap-1 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
        !newer && "sm:col-start-2 sm:items-end sm:text-right",
      )}
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {newer && <ArrowLeft aria-hidden className="size-3.5" />}
        {newer ? "Newer" : "Older"}
        {!newer && <ArrowRight aria-hidden className="size-3.5" />}
      </span>
      <span className="line-clamp-2 font-semibold break-words group-hover:underline group-hover:underline-offset-4">{notice.title}</span>
      <span className="text-xs text-muted-foreground">{dayLabel(notice.publishedAt, now)}</span>
    </Link>
  );
}

export default async function AnnouncementPage({ params }: PageProps<"/announcements/[slug]">) {
  const [viewer, { slug }] = await Promise.all([requireUser(), params]);
  const now = new Date();
  // First, so a notification that is due right now is out before this visit marks the post as read.
  await runAnnouncementDispatch(now);
  const notice = await loadNotice(viewer, slug);
  if (!notice) notFound();
  const meta = CATEGORY_META[notice.category];
  const edited = notice.editedAt && notice.editedAt > notice.publishedAt ? notice.editedAt : null;

  return (
    <>
      {!notice.opened && <MarkRead id={notice.id} />}
      <PageHeader
        title={notice.title}
        description={notice.ownSummary || undefined}
        emoji={meta.emoji}
        tone={meta.tone}
        breadcrumb={[{ label: "Announcements", href: "/announcements" }, { label: notice.title }]}
        actions={
          <>
            {notice.audience === "public" && <ShareButton title={notice.title} path={newsPath(notice.slug)} size="default" />}
            {can(viewer, "announcements.publish") && (
              <Button asChild variant="outline">
                <Link href={`/admin/announcements/${notice.id}`}>
                  <Settings2 aria-hidden data-icon="inline-start" />
                  Manage
                </Link>
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-muted-foreground">
          <CategoryBadge category={notice.category} />
          {notice.pinned && <PinnedBadge />}
          {notice.audience === "leaders" && <AudienceBadge audience="leaders" />}
          <time dateTime={notice.publishedAt.toISOString()}>{formatClub(notice.publishedAt, "EEEE, MMMM d, yyyy")}</time>
          {notice.needsConfirmation && (
            <a href="#confirm" className="inline-flex items-center gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <ConfirmationBadge confirmed={false} />
              <ArrowDown aria-hidden className="size-3.5" />
            </a>
          )}
        </div>
      </PageHeader>

      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
        <div className="min-w-0 space-y-8">
          <article className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-8">
            <AnnouncementBody body={notice.body} linkUrl={notice.linkUrl} linkLabel={notice.linkLabel} />
          </article>
          {notice.needsAck && !notice.wroteIt && (
            <ConfirmPanel
              key={notice.id}
              id={notice.id}
              confirmedLabel={notice.acknowledgedAt ? `on ${momentLabel(notice.acknowledgedAt, now)}` : null}
              seen={textMark({ publishAt: notice.publishedAt, editedAt: notice.editedAt, confirmSince: notice.confirmSince })}
              askedAgainLabel={notice.confirmSince ? momentLabel(notice.confirmSince, now) : null}
            />
          )}
        </div>

        <aside aria-label="About this announcement" className="min-w-0">
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <dt className="text-muted-foreground">Posted</dt>
              <dd className="mt-0.5 font-medium">{momentLabel(notice.publishedAt, now)}</dd>
            </div>
            {edited && (
              <div>
                <dt className="text-muted-foreground">Updated</dt>
                <dd className="mt-0.5 font-medium">{momentLabel(edited, now)}</dd>
              </div>
            )}
            {notice.author && (
              <div>
                <dt className="text-muted-foreground">From</dt>
                <dd className="mt-1">
                  <UserChip user={notice.author} showUsername={false} showRole />
                </dd>
              </div>
            )}
            <div>
              <dt className="text-muted-foreground">Who can see it</dt>
              <dd className="mt-0.5 font-medium">{AUDIENCE_META[notice.audience].who}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {(notice.newer || notice.older) && (
        <nav aria-label="More announcements" className="mt-12 grid gap-4 border-t border-border/70 pt-8 sm:grid-cols-2">
          {notice.newer && <NeighbourLink notice={notice.newer} direction="newer" now={now} />}
          {notice.older && <NeighbourLink notice={notice.older} direction="older" now={now} />}
        </nav>
      )}
    </>
  );
}
