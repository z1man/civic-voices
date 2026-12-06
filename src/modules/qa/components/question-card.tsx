import Link from "next/link";
import { CircleCheck, MessageSquareText } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { cn } from "@/lib/utils";
import type { QuestionSummary } from "../queries";
import { plural, qaListHref } from "../service";
import { AcceptedMarker, AdvisorMarker, Highlighted, TagPill } from "./markers";

const ACTIVITY_GAP_MS = 60_000;

function AnswerTally({ count, accepted }: { count: number; accepted: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        "hidden w-[4.5rem] shrink-0 flex-col items-center justify-center gap-1 self-start rounded-xl px-2 py-3 text-center sm:flex",
        accepted
          ? "bg-leaf-soft text-leaf-ink ring-1 ring-leaf/30"
          : count > 0
            ? "bg-muted/70 text-foreground"
            : "bg-sky-soft/70 text-sky-ink",
      )}
    >
      {accepted ? <CircleCheck className="size-4" strokeWidth={2.5} /> : <MessageSquareText className="size-4 opacity-70" />}
      <span className="font-display text-2xl leading-none font-semibold tabular-nums">{count}</span>
      <span className="text-[0.6875rem] leading-none font-semibold tracking-wide uppercase">{count === 1 ? "answer" : "answers"}</span>
    </div>
  );
}

/** One question in the /qa list. The whole card is clickable; nested links (author, topics) stay on top. */
export function QuestionCard({ question, query = "" }: { question: QuestionSummary; query?: string }) {
  const href = `/qa/${question.id}`;
  const showActivity = question.lastActivityAt.getTime() - question.createdAt.getTime() > ACTIVITY_GAP_MS;
  return (
    <article
      className={cn(
        "group relative flex gap-4 rounded-xl bg-card p-4 text-card-foreground shadow-xs ring-1 ring-foreground/8 sm:p-5",
        "transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        question.status !== "published" && "ring-sun/50",
      )}
    >
      <AnswerTally count={question.answerCount} accepted={question.hasAcceptedAnswer} />
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg leading-snug font-semibold tracking-tight text-pretty break-words">
          <Link
            href={href}
            className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl group-hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Highlighted text={question.title} query={query} />
          </Link>
        </h3>
        {question.excerpt && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed break-words text-muted-foreground">
            <Highlighted text={question.excerpt} query={query} />
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {question.status !== "published" && <StatusBadge status={question.status} />}
          {question.hasAcceptedAnswer && <AcceptedMarker />}
          {(question.askAdvisor || question.advisorAnswered) && <AdvisorMarker answered={question.advisorAnswered} />}
          {question.tags.map((tag) => <TagPill key={tag} tag={tag} href={qaListHref({ tag })} />)}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="relative z-10 max-w-full"><UserChip user={question.author} size="xs" /></span>
          <span>asked <RelativeTime date={question.createdAt} /></span>
          {showActivity && <span>· active <RelativeTime date={question.lastActivityAt} /></span>}
          <span className="font-medium text-foreground sm:sr-only">
            · {plural(question.answerCount, "answer")}
          </span>
        </div>
      </div>
    </article>
  );
}
