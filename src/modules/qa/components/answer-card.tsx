import { CircleCheck, Flag } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { contentVersion } from "@/lib/moderation/version";
import { cn } from "@/lib/utils";
import { QA_ANSWER_TYPE } from "../constants";
import type { AnswerView } from "../queries";
import { AcceptButton } from "./accept-button";
import { EditableAnswer } from "./editable-answer";
import { HelpfulButton, HelpfulCount } from "./helpful-button";
import { AuthorRoleBadge } from "./markers";
import { ModerateButtons } from "./moderate-buttons";

/** What the safety filter noticed. The query strips it for everyone but moderators and the author. */
export function FilterFlags({ flags, own, className }: { flags: string[]; own: boolean; className?: string }) {
  if (!flags.length) return null;
  return (
    <p className={cn("flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground", className)}>
      <Flag aria-hidden className="size-3.5 text-coral-ink" />
      {own ? "Our safety filter noticed:" : "Flagged by the safety filter:"}
      <span className="font-medium text-foreground">{flags.map((flag) => TEXT_FLAG_LABELS[flag as TextFlag] ?? flag).join(", ")}</span>
      {own && <span>— editing it out helps a moderator approve it.</span>}
    </p>
  );
}

export function AnswerCard({ answer, questionId, canPost }: { answer: AnswerView; questionId: string; canPost: boolean }) {
  const label = `Answer by ${answer.author.displayName}${answer.isAccepted ? " (accepted)" : ""}`;
  const footer = (
    <>
      {answer.canVote ? (
        <HelpfulButton answerId={answer.id} count={answer.helpfulCount} pressed={answer.viewerFoundHelpful} />
      ) : (
        <HelpfulCount count={answer.helpfulCount} />
      )}
      {answer.canAccept && <AcceptButton questionId={questionId} answerId={answer.id} accepted={answer.isAccepted} />}
      {!answer.isOwn && <ReportButton targetType={QA_ANSWER_TYPE} targetId={answer.id} noun="answer" />}
      {answer.canModerate && <ModerateButtons type={QA_ANSWER_TYPE} id={answer.id} status={answer.status} noun="answer" version={contentVersion(answer.body)} />}
    </>
  );
  return (
    <article
      id={`answer-${answer.id}`}
      aria-label={label}
      className={cn(
        "scroll-mt-24 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5",
        answer.isAccepted && "bg-linear-to-br from-leaf-soft/70 via-card to-card ring-2 ring-leaf/45",
        answer.status !== "published" && "ring-sun/50",
      )}
    >
      {answer.isAccepted && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-leaf-strong px-2.5 py-1 text-xs font-semibold text-on-leaf">
          <CircleCheck aria-hidden className="size-3.5" strokeWidth={2.5} />
          Accepted answer
        </p>
      )}
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
        <UserChip user={answer.author} size="sm" />
        <AuthorRoleBadge role={answer.author.role} />
        <span className="text-muted-foreground">
          · <RelativeTime date={answer.createdAt} />
          {answer.editedAt && <span className="ml-1 text-xs">(edited)</span>}
        </span>
        {answer.status !== "published" && <StatusBadge status={answer.status} />}
      </header>
      <EditableAnswer answerId={answer.id} body={answer.body} canEdit={answer.isOwn && canPost} canDelete={answer.isOwn} footer={footer}>
        <Markdown source={answer.body} size="sm" className="mt-3 break-words" />
        <FilterFlags flags={answer.flags} own={answer.isOwn} className="mt-3" />
      </EditableAnswer>
    </article>
  );
}
