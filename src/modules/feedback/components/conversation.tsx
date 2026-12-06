import { EyeOff, NotebookPen } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserAvatar } from "@/components/shared/user-avatar";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { AGENT_LABEL, FEEDBACK_STATUS_META, STAFF_LABEL, type FeedbackStatus } from "../constants";
import type { FeedbackDetail, FeedbackPerson, FeedbackReplyView } from "../queries";
import { AgentAvatar, AiBadge, NoticePill } from "./badges";
import { ReplyVisibilityButton } from "./reply-visibility-button";

type Mode = "member" | "staff";

function flagText(flags: string[]): string | null {
  const labels = flags.map((flag) => TEXT_FLAG_LABELS[flag as TextFlag] ?? flag);
  return labels.length ? `Filter flagged: ${labels.join(", ")}` : null;
}

function StatusChange({ status }: { status: FeedbackStatus }) {
  const meta = FEEDBACK_STATUS_META[status];
  const t = tone(meta.tone);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className={cn("size-2 rounded-full", t.fill)} />
      Marked as <span className={cn("font-semibold", t.text)}>{meta.label}</span>
    </span>
  );
}

function who(reply: Pick<FeedbackReplyView, "authorKind" | "author">, mode: Mode, itemAuthorId: string) {
  if (reply.authorKind === "agent") return { name: AGENT_LABEL, badge: <AiBadge /> };
  if (reply.authorKind === "member") {
    return { name: mode === "member" && reply.author?.id === itemAuthorId ? "You" : (reply.author?.displayName ?? "Member"), badge: null };
  }
  return { name: reply.author?.displayName ?? STAFF_LABEL, badge: <NoticePill tone="leaf">{STAFF_LABEL}</NoticePill> };
}

function Avatar({ kind, author }: { kind: FeedbackReplyView["authorKind"]; author: FeedbackPerson | null }) {
  if (kind === "agent") return <AgentAvatar />;
  return <UserAvatar avatar={author?.avatar} role={author?.role} size="md" />;
}

/**
 * The original message followed by every reply, oldest first. Members never receive internal notes
 * or hidden replies (the query filters them); staff see both, clearly marked.
 */
export function Conversation({ item, author, mode }: { item: FeedbackDetail; author: FeedbackPerson; mode: Mode }) {
  const originalFlags = mode === "staff" ? flagText(item.flags) : null;
  return (
    <ol aria-label="Conversation" className="relative grid gap-5 before:absolute before:top-6 before:bottom-6 before:left-5 before:w-px before:bg-border">
      <li className="relative flex gap-3 sm:gap-4">
        <UserAvatar avatar={author.avatar} role={author.role} name={author.displayName} size="md" className="relative z-10" />
        <article className="min-w-0 flex-1 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5">
          <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-semibold">{mode === "member" ? "You" : author.displayName}</span>
            {mode === "staff" && <span className="text-muted-foreground">@{author.username}</span>}
            <span className="text-muted-foreground">· <RelativeTime date={item.createdAt} /></span>
          </header>
          <Markdown source={item.body} size="sm" className="mt-2" />
          {originalFlags && <p className="mt-3 text-xs font-medium text-coral-ink">{originalFlags}</p>}
        </article>
      </li>

      {item.replies.map((reply) => {
        const { name, badge } = who(reply, mode, author.id);
        if (!reply.body && reply.statusTo) {
          return (
            <li key={reply.id} className={cn("relative flex items-center gap-3 pl-3 sm:gap-4", reply.hidden && "opacity-60")}>
              <span aria-hidden className="relative z-10 grid size-4 place-items-center rounded-full bg-background ring-2 ring-border" />
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-2 text-xs text-muted-foreground">
                <StatusChange status={reply.statusTo} />
                <span>by {name}</span>
                <span>· <RelativeTime date={reply.createdAt} /></span>
                {mode === "staff" && reply.authorKind !== "member" && <ReplyVisibilityButton replyId={reply.id} hidden={reply.hidden} compact />}
              </p>
            </li>
          );
        }
        const team = reply.authorKind !== "member";
        return (
          <li key={reply.id} className={cn("relative flex gap-3 sm:gap-4", reply.hidden && "opacity-70")}>
            <span className="relative z-10"><Avatar kind={reply.authorKind} author={reply.author} /></span>
            <article
              className={cn(
                "min-w-0 flex-1 rounded-xl p-4 shadow-xs ring-1 sm:p-5",
                reply.internal
                  ? "bg-sun-soft/70 ring-sun/40"
                  : reply.authorKind === "agent"
                    ? "bg-grape-soft/45 ring-grape/25"
                    : team
                      ? "bg-teal-soft/45 ring-teal/25"
                      : "bg-card ring-foreground/8",
              )}
            >
              <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                <span className="font-semibold">{name}</span>
                {badge}
                <span className="text-muted-foreground">· <RelativeTime date={reply.createdAt} /></span>
                {reply.internal && (
                  <NoticePill tone="sun"><NotebookPen aria-hidden className="size-3.5" />Internal note</NoticePill>
                )}
                {reply.hidden && (
                  <NoticePill tone="ink"><EyeOff aria-hidden className="size-3.5" />Hidden from member</NoticePill>
                )}
                {mode === "staff" && !reply.internal && (
                  <span className="ml-auto"><ReplyVisibilityButton replyId={reply.id} hidden={reply.hidden} /></span>
                )}
              </header>
              {reply.body && <Markdown source={reply.body} size="sm" className="mt-2" />}
              {reply.statusTo && <p className="mt-3"><StatusChange status={reply.statusTo} /></p>}
              {mode === "staff" && flagText(reply.flags) && <p className="mt-3 text-xs font-medium text-coral-ink">{flagText(reply.flags)}</p>}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
