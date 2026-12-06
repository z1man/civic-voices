import Link from "next/link";
import { ArrowUpRight, MessageSquareQuote, TriangleAlert } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserChip } from "@/components/shared/user-chip";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { cn } from "@/lib/utils";
import type { ReviewLogView } from "../queries";
import { formatDay, formatHours, hoursLabel } from "../service";
import { LogStatusPill, Pill } from "./badges";
import { ReviewActions } from "./review-actions";

function flagLabel(flag: string) {
  return TEXT_FLAG_LABELS[flag as TextFlag] ?? flag;
}

/** One entry in the advisor's review queue or history. Nobody reviews their own hours. */
export function ReviewCard({ log, viewerId }: { log: ReviewLogView; viewerId: string }) {
  const summary = `${log.member.displayName} · ${hoursLabel(log.hours)} at ${log.organization}`;
  const own = log.member.id === viewerId;
  return (
    <article aria-labelledby={`review-${log.id}-title`} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <UserChip user={log.member} showRole size="sm" />
          <p className="mt-1 text-xs text-muted-foreground">
            {log.member.grade ? `Grade ${log.member.grade} · ` : ""}logged <RelativeTime date={log.createdAt} />
          </p>
        </div>
        <LogStatusPill status={log.status} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Served {formatDay(log.servedOn, "EEE, MMM d, yyyy")}
          </p>
          <h2 id={`review-${log.id}-title`} className="mt-1 font-display text-xl leading-snug font-semibold tracking-tight break-words">
            {log.organization}
          </h2>
          {log.opportunity && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              Listing:{" "}
              <Link
                href={`/volunteer/${log.opportunity.id}`}
                className="inline-flex items-center gap-0.5 rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {log.opportunity.title}
                <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
              {!log.opportunity.active && " (archived)"}
            </p>
          )}
          <p className="mt-2.5 text-[0.9375rem] break-words">{log.activity}</p>
          {log.reflection && (
            <blockquote className="mt-3 border-l-2 border-leaf/50 pl-3 text-sm whitespace-pre-line text-muted-foreground">
              <span className="sr-only">Reflection: </span>
              {log.reflection}
            </blockquote>
          )}
          {log.flags.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="sr-only">Filter flags:</span>
              {log.flags.map((flag) => (
                <Pill key={flag} tone="coral">
                  <TriangleAlert aria-hidden className="size-3.5" />
                  {flagLabel(flag)}
                </Pill>
              ))}
            </p>
          )}
          {log.reviewNote && (
            <div className={cn("mt-3 flex gap-2.5 rounded-lg p-3 text-sm", log.status === "rejected" ? "bg-coral-soft/70" : "bg-leaf-soft/70")}>
              <MessageSquareQuote aria-hidden className={cn("mt-0.5 size-4 shrink-0", log.status === "rejected" ? "text-coral-ink" : "text-leaf-ink")} />
              <p className="min-w-0 whitespace-pre-line">
                <span className="font-semibold">Note to the member: </span>
                {log.reviewNote}
              </p>
            </div>
          )}
          {log.reviewedAt && (
            <p className="mt-3 text-xs text-muted-foreground">
              {log.status === "approved" ? "Approved" : "Not approved"} by {log.reviewerName ?? "a former admin"} · <RelativeTime date={log.reviewedAt} />
            </p>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 sm:min-w-32 sm:flex-col sm:justify-center sm:text-center">
          <p className="font-display text-3xl leading-none font-semibold tabular-nums">
            {formatHours(log.hours)}
            <span className="ml-1 font-sans text-sm font-medium text-muted-foreground sm:ml-0 sm:block">{log.hours === 1 ? "hour" : "hours"}</span>
          </p>
          <p className="text-xs font-semibold text-sun-ink">
            {log.projectedReward.xp > 0
              ? `${log.status === "approved" ? "Earned" : "Earns"} +${log.projectedReward.xp} XP`
              : log.status === "approved" ? "No XP earned" : "Already rewarded"}
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-border/70 pt-4">
        {own ? (
          <p className="text-sm text-muted-foreground">These are your own hours, so another admin needs to review them.</p>
        ) : (
          <ReviewActions id={log.id} status={log.status} summary={summary} reward={log.projectedReward} version={log.updatedAt.toISOString()} />
        )}
      </div>
    </article>
  );
}
