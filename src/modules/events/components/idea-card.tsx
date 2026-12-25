import Link from "next/link";
import { CalendarCheck2, MessageCircleReply } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { formatDay } from "@/lib/dates";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { cn } from "@/lib/utils";
import { EVENT_IDEA_TYPE } from "../constants";
import type { IdeaView } from "../queries";
import { memberHref, staffHref } from "../service";
import { AnswerIdea, ModerateIdea, OwnIdea, VoteButton, VoteCount } from "./idea-controls";
import { OutcomePill } from "./pills";

const flagLabel = (flag: string) => TEXT_FLAG_LABELS[flag as TextFlag]?.toLowerCase() ?? flag;

/**
 * One idea with its votes, the team's answer and what the viewer can do with it. `staff` adds the organizer's
 * tools; `canVote` is false for guests. Text is plain (never Markdown).
 */
export function IdeaCard({ idea, canVote, staff = false, highlight = false }: { idea: IdeaView; canVote: boolean; staff?: boolean; highlight?: boolean }) {
  const open = idea.outcome === "open" && idea.status === "published";
  const text = (
    <>
      <h3 className="font-display text-lg leading-snug font-semibold tracking-tight text-balance break-words">{idea.title}</h3>
      {idea.details && <p className="mt-1.5 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line text-muted-foreground">{idea.details}</p>}
    </>
  );
  return (
    <li
      id={`idea-${idea.id}`}
      className={cn("flex scroll-mt-24 gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:gap-5 sm:p-5", highlight && "ring-2 ring-primary/50")}
    >
      <div className="shrink-0">
        {open && canVote && !idea.isOwn && !staff ? (
          <VoteButton ideaId={idea.id} title={idea.title} votes={idea.votes} voted={idea.voted} />
        ) : (
          <VoteCount votes={idea.votes} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {(idea.status !== "published" || idea.outcome !== "open") && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {idea.status !== "published" && <StatusBadge status={idea.status} />}
            {idea.outcome !== "open" && <OutcomePill outcome={idea.outcome} />}
          </div>
        )}
        {idea.isOwn && !staff ? (
          <OwnIdea idea={{ id: idea.id, title: idea.title, details: idea.details }} editable={idea.outcome === "open"}>
            {text}
          </OwnIdea>
        ) : (
          text
        )}
        {idea.flags.length > 0 && (
          <p className="mt-2 text-xs text-sun-ink">
            Our filter noticed: {idea.flags.map(flagLabel).join(", ")}.{idea.isOwn && (idea.status === "pending" ? " You can edit it out while a moderator takes a look." : " Edit it out and save it. Then a moderator looks at it again.")}
          </p>
        )}
        {idea.staffNote && (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-muted/60 px-3.5 py-3 text-sm">
            <MessageCircleReply aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="min-w-0 break-words">
              <span className="font-semibold">Club leaders: </span>
              {idea.staffNote}
            </p>
          </div>
        )}
        {idea.event && (
          <p className="mt-3 flex items-start gap-2 text-sm">
            <CalendarCheck2 aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-ink" />
            <span>
              <Link
                href={staff ? staffHref(idea.event.id) : memberHref(idea.event.slug)}
                className="font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {idea.event.title}
              </Link>{" "}
              <span className="text-muted-foreground">
                {idea.event.status === "draft" ? "(draft)" : idea.event.status === "cancelled" ? "(cancelled)" : `on ${formatDay(idea.event.startsAt)}`}
              </span>
            </span>
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
          <UserChip user={idea.author} size="xs" />
          <span>
            <RelativeTime date={idea.createdAt} />
            {idea.editedAt && " · edited"}
          </span>
          {!idea.isOwn && !staff && (
            <span className="ml-auto">
              <ReportButton targetType={EVENT_IDEA_TYPE} targetId={idea.id} noun="idea" />
            </span>
          )}
        </div>
        {(staff || idea.canModerate) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3 empty:hidden">
            {staff && idea.status === "published" && (
              <AnswerIdea ideaId={idea.id} title={idea.title} outcome={idea.outcome} canReopen={idea.outcome === "declined" || !idea.event || idea.event.status === "cancelled"} />
            )}
            {idea.canModerate && idea.version && <ModerateIdea ideaId={idea.id} status={idea.status} version={idea.version} />}
            {staff && idea.status !== "published" && !idea.canModerate && (
              <p className="text-sm text-muted-foreground">
                {idea.status === "pending" ? "This is your idea, so the advisor reviews it." : "This is your idea, so only the advisor can put it back."}
              </p>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
