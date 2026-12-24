import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, LockKeyhole } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { UserChip } from "@/components/shared/user-chip";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getSetting } from "@/lib/settings";
import { plural, truncate } from "@/lib/text";
import { NoAccess } from "@/modules/admin/components/no-access";
import { PUBLIC_LOCKED } from "@/modules/announcements/access";
import { AnnouncementBody } from "@/modules/announcements/components/announcement-body";
import { AudienceBadge, CategoryBadge, PhaseBadge, PinnedBadge } from "@/modules/announcements/components/badges";
import { PublishPlan } from "@/modules/announcements/components/publish-plan";
import { BannerControl, StaffActions } from "@/modules/announcements/components/staff-actions";
import { Meter } from "@/modules/announcements/components/staff-list";
import { AUDIENCE_META, CATEGORY_META, PHASE_META } from "@/modules/announcements/constants";
import { runAnnouncementDispatch } from "@/modules/announcements/dispatch";
import { canManageBanner, getAudienceReach, getStaffAnnouncement, type StaffPostDetail } from "@/modules/announcements/queries";
import { announcementPath, bannerFor, canBeBanner, isBannerOf, momentLabel, newsPath, publishPlan, restoredPhase, untilLabel } from "@/modules/announcements/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Announcement" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/announcements")!;

function Card({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <h2 id={id} className="mb-3 font-display text-lg font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** How far it got, and who still has to confirm. Names appear only for missing confirmations. */
function Readers({ post, now }: { post: StaffPostDetail; now: Date }) {
  const { stats, notConfirmed } = post;
  if (!stats) return null;
  if (stats.audience === 0) return <p className="text-sm text-muted-foreground">Nobody else is in this audience yet.</p>;
  return (
    <div className="grid gap-4">
      <Meter value={stats.read} total={stats.audience} label="read it" barClassName="bg-teal" />
      {post.needsAck && <Meter value={stats.acknowledged} total={stats.audience} label="confirmed" barClassName="bg-sun" />}
      {post.confirmSince && (
        <p className="text-xs text-muted-foreground">Counted since {momentLabel(post.confirmSince, now)}, when everyone was asked to confirm again.</p>
      )}
      {notConfirmed && (
        <div className="border-t border-border/70 pt-4">
          {notConfirmed.length === 0 ? (
            <p className="flex items-center gap-2 text-sm font-medium text-leaf-ink">
              <CircleCheck aria-hidden className="size-4 shrink-0" />
              Everyone has confirmed.
            </p>
          ) : (
            <>
              <h3 id="missing-title" className="font-sans text-sm font-semibold tracking-normal">
                Not confirmed yet ({notConfirmed.length})
              </h3>
              <ul aria-labelledby="missing-title" className="mt-3 grid max-h-72 gap-2.5 overflow-y-auto p-0.5">
                {notConfirmed.map((person) => (
                  <li key={person.username} className="min-w-0">
                    <UserChip user={person} size="xs" showRole />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">Only student leaders and the advisor see this list. Please remind people kindly.</p>
            </>
          )}
        </div>
      )}
      {!post.needsAck && <p className="text-xs text-muted-foreground">Who read it stays private. Turn on “Ask readers to confirm” when you need names.</p>}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium break-words">{children}</dd>
    </div>
  );
}

export default async function StaffAnnouncementPage({ params }: PageProps<"/admin/announcements/[postId]">) {
  const [viewer, { postId }] = await Promise.all([requireUser(), params]);
  if (!can(viewer, "announcements.publish")) return <NoAccess item={nav} />;
  const now = new Date();
  await runAnnouncementDispatch(now);
  const post = await getStaffAnnouncement(viewer, postId, now);
  if (!post) notFound();

  const waiting = post.phase === "draft" || post.phase === "scheduled";
  // The notification skips whoever puts the post out: the viewer if they publish it now, else the person who scheduled it.
  const [reachNow, reachLater, banner] = await Promise.all([
    waiting ? getAudienceReach(viewer, viewer.id, now) : null,
    post.phase === "scheduled" ? getAudienceReach(viewer, post.editorId, now) : null,
    canManageBanner(viewer) && post.phase === "live" && canBeBanner(post.audience) ? getSetting("announcement") : null,
  ]);
  const planFor = (publishAt: Date | null, reach: typeof reachNow) =>
    reach
      ? publishPlan(
          {
            audience: post.audience,
            live: false,
            ended: false,
            publishAt,
            expiresAt: post.expiresAt,
            pinned: post.pinned,
            needsAck: post.needsAck,
            confirmed: post.stats?.acknowledged ?? 0,
            confirmAgain: false,
            reach: reach[post.audience],
            notifiedAt: post.notifiedAt,
          },
          now,
        )
      : [];
  const meta = CATEGORY_META[post.category];
  const canShowBanner = canManageBanner(viewer) && post.phase === "live" && canBeBanner(post.audience);
  const isBanner = isBannerOf(banner, post.slug);

  return (
    <>
      <PageHeader
        size="compact"
        title={post.title}
        description={
          post.phase === "scheduled" && post.publishAt
            ? `Goes live ${momentLabel(post.publishAt, now)}, Pacific time (${untilLabel(post.publishAt, now)}).`
            : PHASE_META[post.phase].description
        }
        emoji={meta.emoji}
        tone={meta.tone}
        breadcrumb={[{ label: "Announcements", href: "/admin/announcements" }, { label: post.title }]}
        actions={<PhaseBadge phase={post.phase} />}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <figure className="min-w-0">
          <figcaption className="mb-3 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">How it reads</figcaption>
          <article className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={post.category} />
              {post.pinned && <PinnedBadge />}
              <AudienceBadge audience={post.audience} />
            </div>
            <h2 className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-balance break-words">{post.title}</h2>
            {post.ownSummary && <p className="mt-3 text-lg text-pretty break-words text-muted-foreground">{post.ownSummary}</p>}
            <div className="mt-6 border-t border-border/70 pt-6">
              {post.body || post.linkUrl ? (
                <AnnouncementBody body={post.body} linkUrl={post.linkUrl} linkLabel={post.linkLabel} forVisitors={post.audience === "public"} />
              ) : (
                <p className="text-sm text-muted-foreground italic">Nothing written yet.</p>
              )}
            </div>
          </article>
        </figure>

        <aside aria-label="Manage this announcement" className="order-first grid min-w-0 gap-5 lg:sticky lg:top-20 lg:order-none">
          <Card id="actions-title" title={waiting ? "Next step" : "Manage"}>
            {post.canManage ? (
              <StaffActions
                notifies={!post.notifiedAt && !!reachNow && reachNow[post.audience].total > 0}
                plan={planFor(null, reachNow)}
                post={{
                  id: post.id,
                  version: post.version,
                  title: post.title,
                  summary: truncate(post.summary, 160),
                  category: post.category,
                  audience: post.audience,
                  phase: post.phase,
                  pinned: post.pinned,
                  canDelete: post.canDelete,
                  readerHref: post.audience === "public" ? newsPath(post.slug) : announcementPath(post.slug),
                  publishedLabel: post.publishAt ? momentLabel(post.publishAt, now) : null,
                  restoresTo: restoredPhase(post, now),
                  notified: !!post.notifiedAt,
                }}
              />
            ) : (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
                {PUBLIC_LOCKED}
              </p>
            )}
          </Card>

          {waiting && (
            <Card id="plan-title" title={post.phase === "scheduled" ? "When it goes live" : "When it's published"}>
              <PublishPlan
                lines={post.phase === "scheduled" ? planFor(post.publishAt, reachLater) : planFor(null, reachNow)}
                audience={post.audience}
              />
            </Card>
          )}

          {post.stats && (
            <Card id="readers-title" title="Readers">
              <Readers post={post} now={now} />
            </Card>
          )}

          {canShowBanner && (
            <Card id="banner-title" title="Site banner">
              <BannerControl id={post.id} banner={isBanner && banner ? banner : bannerFor(post)} isCurrent={isBanner} replaces={banner && !isBanner ? banner.text : null} />
            </Card>
          )}

          <Card id="details-title" title="Details">
            <dl className="grid gap-3.5 text-sm">
              <Fact label="Audience">{AUDIENCE_META[post.audience].who}</Fact>
              {post.publishAt && !waiting && <Fact label="Published">{momentLabel(post.publishAt, now)}</Fact>}
              {post.expiresAt && !waiting && <Fact label={post.phase === "expired" ? "Ended" : "Comes down"}>{momentLabel(post.expiresAt, now)}</Fact>}
              {post.notifiedAt && (
                <Fact label="Notification">
                  {post.notifiedCount === null ? "Sent" : `Sent to ${plural(post.notifiedCount, "person", "people")},`}{" "}
                  <span className="whitespace-nowrap">{momentLabel(post.notifiedAt, now)}</span>
                </Fact>
              )}
              {post.author && (
                <div className="grid gap-1">
                  <dt className="text-muted-foreground">Written by</dt>
                  <dd>
                    <UserChip user={post.author} size="xs" showRole />
                  </dd>
                </div>
              )}
              <Fact label="Last change">
                {momentLabel(post.updatedAt, now)}
                {post.editorName && ` by ${post.editorName}`}
              </Fact>
              {!waiting && (
                <div className="grid gap-0.5">
                  <dt className="text-muted-foreground">Address</dt>
                  <dd className="font-mono text-xs leading-5 break-all">{post.audience === "public" ? newsPath(post.slug) : announcementPath(post.slug)}</dd>
                </div>
              )}
            </dl>
          </Card>
        </aside>
      </div>
    </>
  );
}
