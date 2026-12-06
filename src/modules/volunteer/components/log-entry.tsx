import Link from "next/link";
import { ArrowUpRight, MessageSquareQuote } from "lucide-react";
import { cn } from "@/lib/utils";
import { LOG_STATUS_META } from "../constants";
import type { LogView, OpportunityOption } from "../queries";
import { formatDay, formatHours } from "../service";
import { LogStatusPill, Pill } from "./badges";
import { LogEntryActions } from "./log-entry-actions";

/** One entry in the member's own log (private). Pending entries can be edited or deleted. */
export function LogEntry({
  log,
  highlighted = false,
  options,
  today,
  earliest,
}: {
  log: LogView;
  highlighted?: boolean;
  options: OpportunityOption[];
  today: string;
  earliest: string;
}) {
  const label = `${log.organization}, ${formatDay(log.servedOn, "MMM d")}`;
  const rewarded = log.reward.xp > 0 || log.reward.coins > 0;
  return (
    <li
      id={`log-${log.id}`}
      tabIndex={-1}
      aria-label={highlighted ? `${label} — ${LOG_STATUS_META[log.status].label}` : undefined}
      className={cn(
        "flex scroll-mt-24 gap-3.5 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 outline-none sm:gap-4 sm:p-5",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        highlighted && "ring-2 ring-primary/70",
      )}
    >
      <div aria-hidden className="flex w-13 shrink-0 flex-col items-center self-start rounded-lg bg-muted/70 px-1 py-2 text-center">
        <span className="text-[0.6875rem] font-semibold tracking-wider text-muted-foreground uppercase">{formatDay(log.servedOn, "MMM")}</span>
        <span className="font-display text-2xl leading-none font-semibold tabular-nums">{formatDay(log.servedOn, "d")}</span>
        <span className="mt-0.5 text-[0.6875rem] text-muted-foreground tabular-nums">{formatDay(log.servedOn, "yyyy")}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="leading-snug font-semibold break-words">{log.organization}</h3>
            <p className="sr-only">Served on {formatDay(log.servedOn, "EEEE, MMMM d, yyyy")}</p>
            <p className="mt-0.5 text-[0.9375rem] break-words text-foreground/90">{log.activity}</p>
          </div>
          <p className="shrink-0 text-right font-display text-xl leading-tight font-semibold tabular-nums">
            {formatHours(log.hours)}
            <span className="block font-sans text-xs font-medium text-muted-foreground">{log.hours === 1 ? "hour" : "hours"}</span>
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <LogStatusPill status={log.status} />
          {log.status === "approved" && rewarded && (
            <Pill tone="sun">
              +{log.reward.xp} XP{log.reward.coins > 0 ? ` · +${log.reward.coins} coins` : ""}
            </Pill>
          )}
          {log.opportunity?.active && (
            <Link
              href={`/volunteer/${log.opportunity.id}`}
              className="inline-flex items-center gap-0.5 rounded-sm text-xs font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {log.opportunity.title}
              <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </div>

        {log.reviewNote && (
          <div className={cn("mt-3 flex gap-2.5 rounded-lg p-3 text-sm", log.status === "rejected" ? "bg-coral-soft/70" : "bg-leaf-soft/70")}>
            <MessageSquareQuote aria-hidden className={cn("mt-0.5 size-4 shrink-0", log.status === "rejected" ? "text-coral-ink" : "text-leaf-ink")} />
            <div className="min-w-0">
              <p className="font-semibold">Note from {log.reviewerName ?? "the club advisor"}</p>
              <p className="mt-0.5 whitespace-pre-line text-foreground/85">{log.reviewNote}</p>
            </div>
          </div>
        )}

        {log.reflection && (
          <details className="group/reflection mt-3 text-sm">
            <summary className="w-fit cursor-pointer rounded-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
              Your reflection
            </summary>
            <p className="mt-1.5 border-l-2 border-leaf/50 pl-3 whitespace-pre-line text-foreground/85">{log.reflection}</p>
          </details>
        )}

        {log.status === "pending" && (
          <div className="mt-3 border-t border-border/70 pt-3">
            <LogEntryActions
              label={label}
              options={options}
              today={today}
              earliest={earliest}
              log={{
                id: log.id,
                opportunityId: log.opportunityId,
                organization: log.organization,
                activity: log.activity,
                servedOn: log.servedOn,
                hours: log.hours,
                reflection: log.reflection,
              }}
            />
          </div>
        )}
        {log.status === "rejected" && (
          <p className="mt-3 text-xs text-muted-foreground">Fix what the note asks for, then log it again as a new entry.</p>
        )}
      </div>
    </li>
  );
}
