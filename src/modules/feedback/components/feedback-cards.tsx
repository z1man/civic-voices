import Link from "next/link";
import { ChevronRight, MessageSquareText, TriangleAlert } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserChip } from "@/components/shared/user-chip";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { FEEDBACK_KIND_META } from "../constants";
import type { FeedbackSummary, StaffFeedbackSummary } from "../queries";
import { AiBadge, FeedbackStatusBadge, NoticePill } from "./badges";

function plural(count: number, word: string, many = `${word}s`) {
  return `${count} ${count === 1 ? word : many}`;
}

/** A member's own feedback in their list. */
export function MyFeedbackCard({ item }: { item: FeedbackSummary }) {
  const kind = FEEDBACK_KIND_META[item.kind];
  return (
    <article className="group relative flex items-center gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-colors hover:bg-muted/40 sm:p-5">
      <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tone(kind.tone).softBg)}>
        <Emoji name={kind.emoji} size={30} decorative />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">
          #{item.number} · {kind.short} · <RelativeTime date={item.createdAt} />
        </p>
        <h2 className="mt-0.5 font-display text-lg leading-snug font-semibold break-words">
          <Link
            href={`/feedback/${item.number}`}
            className="rounded outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {item.title}
          </Link>
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <FeedbackStatusBadge status={item.status} />
          {item.teamReplyAt && <NoticePill tone="leaf"><MessageSquareText aria-hidden className="size-3.5" />Team replied</NoticePill>}
          <span className="text-xs text-muted-foreground">{plural(item.replyCount, "reply", "replies")}</span>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </article>
  );
}

/** Blog-style card for the admin inbox. */
export function InboxCard({ item }: { item: StaffFeedbackSummary }) {
  const kind = FEEDBACK_KIND_META[item.kind];
  const t = tone(kind.tone);
  return (
    <article className="group relative rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-sm hover:ring-foreground/15 sm:p-6">
      <div className="flex gap-4">
        <span aria-hidden className={cn("hidden size-14 shrink-0 place-items-center rounded-2xl sm:grid", t.softBg)}>
          <Emoji name={kind.emoji} size={36} decorative />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("flex flex-wrap items-center gap-x-1.5 text-xs font-semibold tracking-[0.08em] uppercase", t.text)}>
            <span>#{item.number}</span>
            <span aria-hidden>·</span>
            <span>{kind.short}</span>
            {item.pagePath && (
              <>
                <span aria-hidden>·</span>
                <span className="max-w-[16rem] truncate font-mono tracking-normal normal-case">{item.pagePath}</span>
              </>
            )}
          </p>
          <h2 className="mt-1.5 font-display text-xl leading-snug font-semibold tracking-tight break-words sm:text-[1.375rem]">
            <Link
              href={`/admin/feedback/${item.number}`}
              className="rounded outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {item.title}
            </Link>
          </h2>
          <p className="mt-2 line-clamp-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{item.excerpt}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <UserChip user={item.author} size="xs" showRole link={false} />
            <span className="text-xs text-muted-foreground">
              <RelativeTime date={item.lastActivityAt} /> · {plural(item.replyCount, "message")}
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <FeedbackStatusBadge status={item.status} />
              {item.needsReply && <NoticePill tone="sun">Needs reply</NoticePill>}
              {item.agentReplied && <AiBadge label="AI replied" />}
              {item.flags.length > 0 && (
                <NoticePill tone="coral"><TriangleAlert aria-hidden className="size-3.5" />Flagged</NoticePill>
              )}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
