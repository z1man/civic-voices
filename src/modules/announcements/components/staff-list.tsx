import Link from "next/link";
import { ChevronRight, Megaphone } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CATEGORY_META } from "../constants";
import type { PostStats, StaffPost } from "../queries";
import { momentLabel, untilLabel } from "../service";
import { AudienceBadge, PhaseBadge, PinnedBadge } from "./badges";

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** "12 of 42 read it" with a thin bar. The words carry the numbers; the bar is decoration. */
export function Meter({ value, total, label, barClassName }: { value: number; total: number; label: string; barClassName: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground tabular-nums">{value}</span> of <span className="tabular-nums">{total}</span> {label}
        </span>
        <span aria-hidden className="tabular-nums">
          {percent(value, total)}%
        </span>
      </p>
      <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <div className={cn("h-full rounded-full", barClassName)} style={{ width: `${percent(value, total)}%` }} />
      </div>
    </div>
  );
}

function ReachMeters({ stats, needsAck }: { stats: PostStats; needsAck: boolean }) {
  if (stats.audience === 0) return <p className="text-xs text-muted-foreground">Nobody else is in this audience yet.</p>;
  return (
    <>
      <Meter value={stats.read} total={stats.audience} label="read it" barClassName="bg-teal" />
      {needsAck && <Meter value={stats.acknowledged} total={stats.audience} label="confirmed" barClassName="bg-sun" />}
    </>
  );
}

function When({ post, now }: { post: StaffPost; now: Date }) {
  switch (post.phase) {
    case "scheduled":
      return post.publishAt ? (
        <>
          Goes live {momentLabel(post.publishAt, now)} ({untilLabel(post.publishAt, now)})
        </>
      ) : null;
    case "live":
      return (
        <>
          {post.publishAt && <>Published {momentLabel(post.publishAt, now)}</>}
          {post.expiresAt && <> · Comes down {momentLabel(post.expiresAt, now)}</>}
        </>
      );
    case "expired":
      return post.expiresAt ? <>Ended {momentLabel(post.expiresAt, now)}</> : null;
    default:
      return (
        <>
          {post.phase === "archived" ? "Taken down" : "Edited"} <RelativeTime date={post.updatedAt} />
          {post.author && post.phase === "draft" && <> · by {post.author.displayName}</>}
        </>
      );
  }
}

/** Rows on /admin/announcements: what it is, who it's for, when it goes or went live, and how far it has reached. */
export function StaffPostList({ posts, now, bannerId, label }: { posts: readonly StaffPost[]; now: Date; bannerId: string | null; label: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {posts.map((post) => {
        const meta = CATEGORY_META[post.category];
        return (
          <li
            key={post.id}
            className="group relative flex flex-col gap-4 px-4 py-4 transition-colors focus-within:bg-muted/40 hover:bg-muted/40 sm:px-5 md:flex-row md:items-center md:gap-6"
          >
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tone(meta.tone).softBg)}>
                <Emoji name={meta.emoji} size={28} decorative />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-sans text-base leading-snug font-semibold tracking-normal break-words">
                  <Link
                    href={`/admin/announcements/${post.id}`}
                    className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                  >
                    {post.title}
                  </Link>
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <AudienceBadge audience={post.audience} />
                  {(post.phase === "expired" || post.phase === "archived") && <PhaseBadge phase={post.phase} />}
                  {post.pinned && post.phase !== "archived" && <PinnedBadge />}
                  {bannerId === post.id && (
                    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-sky-soft px-2 text-xs font-semibold text-sky-ink">
                      <Megaphone aria-hidden className="size-3.5" />
                      Site banner
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {meta.label} · <When post={post} now={now} />
                </p>
              </div>
            </div>
            {post.stats && (
              <div className="grid shrink-0 gap-3 pl-15 md:w-52 md:pl-0">
                <ReachMeters stats={post.stats} needsAck={post.needsAck} />
              </div>
            )}
            <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 md:block" />
          </li>
        );
      })}
    </ul>
  );
}
