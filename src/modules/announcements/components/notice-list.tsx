import Link from "next/link";
import { ArrowRight, Pin } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { Emoji } from "@/components/shared/emoji";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CATEGORY_META } from "../constants";
import type { NoticeCard } from "../queries";
import { announcementPath, dayLabel } from "../service";
import { AudienceBadge, CategoryBadge, ConfirmationBadge, UnreadDot } from "./badges";

type Row = Pick<NoticeCard, "slug" | "title" | "summary" | "category" | "audience" | "publishedAt" | "unread" | "needsConfirmation">;

function Posted({ date, now }: { date: Date; now: Date }) {
  return <time dateTime={date.toISOString()}>{dayLabel(date, now)}</time>;
}

/**
 * Notice board rows. Unread ones carry a dot, a bold title and a tinted row; read ones step back. Pass
 * `linked={false}` for a preview that goes nowhere.
 */
export function NoticeList({
  notices,
  now,
  label,
  linked = true,
  className,
}: {
  notices: readonly Row[];
  now: Date;
  label: string;
  linked?: boolean;
  className?: string;
}) {
  return (
    <DataList aria-label={label} className={className}>
      {notices.map((notice) => {
        const meta = CATEGORY_META[notice.category];
        return (
          <DataListItem
            key={notice.slug}
            href={linked ? announcementPath(notice.slug) : undefined}
            emoji={meta.emoji}
            tone={meta.tone}
            active={notice.unread}
            title={
              <span className={cn("break-words", !notice.unread && "font-medium text-foreground/85")}>
                {notice.unread && <UnreadDot />}
                {notice.title}
              </span>
            }
            description={notice.summary || undefined}
            meta={
              <>
                <span>{meta.label}</span>
                <span aria-hidden>·</span>
                <Posted date={notice.publishedAt} now={now} />
                {notice.audience === "leaders" && <AudienceBadge audience="leaders" />}
                {notice.needsConfirmation && <ConfirmationBadge confirmed={false} />}
              </>
            }
          />
        );
      })}
    </DataList>
  );
}

/** Pinned posts as cards above the list. Two side by side when there are several. */
export function PinnedNotices({ notices, now }: { notices: readonly NoticeCard[]; now: Date }) {
  return (
    <ul className={cn("grid gap-4", notices.length > 1 && "md:grid-cols-2")}>
      {notices.map((notice) => {
        const meta = CATEGORY_META[notice.category];
        const t = tone(meta.tone);
        return (
          <li key={notice.id} className="min-w-0">
            <article
              data-unread={notice.unread || undefined}
              className={cn(
                "group relative isolate flex h-full flex-col overflow-hidden rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow duration-200 hover:shadow-md sm:p-6",
                "has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50",
                notice.unread && "ring-2 ring-primary/35",
              )}
            >
              <div aria-hidden className={cn("pattern-fade-b absolute inset-x-0 top-0 -z-10 h-40", t.gradient)} />
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-6 items-center gap-1 text-xs font-semibold text-coral-ink">
                    <Pin aria-hidden className="size-3.5" strokeWidth={2.25} />
                    Pinned
                  </span>
                  <CategoryBadge category={notice.category} />
                  {notice.audience === "leaders" && <AudienceBadge audience="leaders" />}
                </div>
                <Emoji name={meta.emoji} size={44} decorative className="-mt-1 rotate-6 transition-transform duration-300 group-hover:rotate-0" />
              </div>
              <h3 className="mt-3 max-w-2xl font-display text-xl leading-snug font-semibold tracking-tight text-balance break-words sm:text-2xl">
                <Link href={announcementPath(notice.slug)} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
                  {notice.unread && <UnreadDot className="align-[0.18em]" />}
                  {notice.title}
                </Link>
              </h3>
              {notice.summary && (
                <p className="mt-2 line-clamp-3 max-w-2xl text-[0.9375rem] break-words text-muted-foreground">{notice.summary}</p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-5 text-sm text-muted-foreground">
                <Posted date={notice.publishedAt} now={now} />
                {notice.needsConfirmation && <ConfirmationBadge confirmed={false} />}
                <span aria-hidden className={cn("ml-auto inline-flex items-center gap-1 font-semibold", t.text)}>
                  Read
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
