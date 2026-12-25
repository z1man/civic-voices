import { Flag, Lock, MessageSquareDashed, Pencil, Pin } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { cn } from "@/lib/utils";
import { FORUM_THREAD_TYPE, REMOVED_LABEL } from "../constants";
import { contentVersion } from "@/lib/moderation/version";
import type { ReplyView, ThreadDetail } from "../queries";
import { canModerateItem } from "../service";
import { ReactionBar } from "./reaction-bar";
import { ReplyFrame } from "./replies";
import { LOCKED_FLAG, PINNED_FLAG, ThreadFlag } from "./thread-list";
import { ThreadMenu } from "./thread-menu";

const PENDING_RING = "ring-sun/70";

function EditedMark({ date }: { date: Date }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Pencil aria-hidden className="size-3" />
      Edited <RelativeTime date={date} />
    </span>
  );
}

/** Explains a non-published item to the only people who can see it (its author and moderators). */
function VisibilityNote({
  status,
  flags,
  isAuthor,
  noun,
}: {
  status: ThreadDetail["status"];
  flags: string[];
  isAuthor: boolean;
  noun: string;
}) {
  if (status === "published") return null;
  const labels = flags.map((flag) => (flag in TEXT_FLAG_LABELS ? TEXT_FLAG_LABELS[flag as TextFlag] : flag));
  const text =
    status === "pending"
      ? isAuthor
        ? `Only you and the moderators can see this ${noun} until it's approved.`
        : `This ${noun} is waiting in the moderation queue — members can't see it yet.`
      : isAuthor
        ? `A moderator ${status === "hidden" ? "hid" : "didn't approve"} this ${noun}, so other members can't see it. Editing it sends it back for review.`
        : `Members can't see this ${noun}.`;
  return (
    <div className="mt-3 grid gap-1 rounded-lg bg-muted/70 px-3 py-2 text-sm text-muted-foreground">
      <p>{text}</p>
      {labels.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5">
          <Flag aria-hidden className="size-3.5 text-coral-ink" />
          {isAuthor ? "Our safety filter noticed:" : "Flagged by the safety filter:"}
          <span className="font-medium text-foreground">{labels.join(", ")}</span>
          {isAuthor && status === "pending" && <span>— editing it out helps a moderator approve it.</span>}
        </p>
      )}
    </div>
  );
}

/** The opening post of a discussion. */
export function ThreadArticle({ thread, viewer }: { thread: ThreadDetail; viewer: SessionUser }) {
  const isAuthor = thread.authorId === viewer.id;
  const deleted = thread.deletedAt !== null;
  const canReact = can(viewer, "content.post") && thread.status === "published" && !deleted;

  if (deleted) {
    return (
      <article
        aria-label="Removed discussion"
        className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 p-5 text-muted-foreground sm:p-6"
      >
        <MessageSquareDashed aria-hidden className="size-6 shrink-0" />
        <div>
          <p className="font-medium text-foreground italic">{REMOVED_LABEL}</p>
          <p className="mt-0.5 text-sm">
            This discussion was removed. Classmates&apos; replies are still here, and new replies are closed.
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className="rounded-2xl bg-card p-5 text-card-foreground shadow-xs ring-1 ring-foreground/8 sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0">
          {thread.author && <UserChip user={thread.author} size="md" showRole />}
          <p className="-mt-2 flex flex-wrap items-center gap-x-1.5 pl-12 text-xs text-muted-foreground">
            <span>
              Posted <RelativeTime date={thread.createdAt} />
            </span>
            {thread.editedAt && (
              <>
                <span aria-hidden>·</span>
                <EditedMark date={thread.editedAt} />
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {thread.pinned && <ThreadFlag icon={Pin} label="Pinned" className={PINNED_FLAG} />}
          {thread.locked && <ThreadFlag icon={Lock} label="Locked" className={LOCKED_FLAG} />}
          {thread.status !== "published" && <StatusBadge status={thread.status} />}
        </div>
      </header>
      <VisibilityNote status={thread.status} flags={thread.flags} isAuthor={isAuthor} noun="discussion" />
      <div className="mt-5">
        <Markdown source={thread.body} />
      </div>
      <footer className="mt-6 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
        <ReactionBar
          key={`thread-${thread.id}`}
          targetType="thread"
          targetId={thread.id}
          counts={thread.reactions.counts}
          mine={thread.reactions.mine}
          interactive={canReact}
          noun="this discussion"
        />
        <div className="ml-auto flex items-center gap-0.5">
          {!isAuthor && <ReportButton targetType={FORUM_THREAD_TYPE} targetId={thread.id} noun="discussion" />}
          <ThreadMenu
            threadId={thread.id}
            title={thread.title}
            categorySlug={thread.category.slug}
            status={thread.status}
            pinned={thread.pinned}
            locked={thread.locked}
            replyCount={thread.replyCount}
            canEdit={isAuthor && can(viewer, "content.post")}
            canDelete={isAuthor}
            canModerate={canModerateItem(viewer, thread.authorId)}
            version={contentVersion(thread.title, thread.body)}
          />
        </div>
      </footer>
    </article>
  );
}

/** One reply in the thread (or its "Removed by the author" placeholder). */
export function ReplyCard({
  reply,
  thread,
  viewer,
}: {
  reply: ReplyView;
  thread: Pick<ThreadDetail, "authorId" | "status" | "locked" | "deletedAt">;
  viewer: SessionUser;
}) {
  if (reply.deleted || !reply.author) {
    return (
      <li id={`post-${reply.id}`} tabIndex={-1} className="scroll-mt-24 outline-none">
        <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-border bg-card/40 px-4 py-3 text-sm text-muted-foreground italic">
          <MessageSquareDashed aria-hidden className="size-4 shrink-0 not-italic" />
          {REMOVED_LABEL}
        </div>
      </li>
    );
  }
  const isAuthor = reply.authorId === viewer.id;
  const threadOpen = thread.status === "published" && !thread.deletedAt;
  const isOriginalPoster = reply.authorId === thread.authorId && !thread.deletedAt;
  return (
    <li id={`post-${reply.id}`} tabIndex={-1} className="scroll-mt-24 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <article
        aria-label={`Reply from ${reply.author.displayName}`}
        className={cn(
          "rounded-xl bg-card p-4 text-card-foreground shadow-xs ring-1 ring-foreground/8 sm:p-5",
          reply.status === "pending" && PENDING_RING,
        )}
      >
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <UserChip user={reply.author} size="sm" showRole>
            {isOriginalPoster && (
              <span className="rounded-full bg-secondary px-1.5 py-px text-[0.6875rem] leading-4 font-semibold text-secondary-foreground">
                Author
              </span>
            )}
          </UserChip>
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <span aria-hidden className="max-sm:hidden">·</span>
            <RelativeTime date={reply.createdAt} />
            {reply.editedAt && (
              <>
                <span aria-hidden>·</span>
                <EditedMark date={reply.editedAt} />
              </>
            )}
          </p>
          {reply.status !== "published" && (
            <span className="ml-auto">
              <StatusBadge status={reply.status} />
            </span>
          )}
        </header>
        <VisibilityNote status={reply.status} flags={reply.flags} isAuthor={isAuthor} noun="reply" />
        <ReplyFrame
          replyId={reply.id}
          status={reply.status}
          authorName={reply.author.displayName}
          isOwn={isAuthor}
          editableBody={isAuthor ? reply.body : undefined}
          canEdit={isAuthor && can(viewer, "content.post") && threadOpen && !thread.locked}
          canDelete={isAuthor}
          canModerate={canModerateItem(viewer, reply.authorId)}
          version={contentVersion(reply.body)}
          reactions={{
            counts: reply.reactions.counts,
            mine: reply.reactions.mine,
            interactive: can(viewer, "content.post") && reply.status === "published" && threadOpen,
          }}
        >
          <Markdown source={reply.body} size="sm" />
        </ReplyFrame>
      </article>
    </li>
  );
}
