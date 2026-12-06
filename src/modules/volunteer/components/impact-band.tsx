import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { ClubImpact } from "../queries";
import { formatHours } from "../service";

function plural(count: number, word: string) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? word : `${word}s`}`;
}

/**
 * The cooperative club total ("Together we've served N hours"): approved hours only, no names.
 * `mine` adds the viewer's own approved hours as a private link to their log.
 */
export function ImpactBand({ impact, mine }: { impact: ClubImpact; mine?: { approvedHours: number; pendingCount: number } | null }) {
  const leaf = tone("leaf");
  return (
    <section aria-labelledby="impact-title" className="relative isolate overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8">
      <div aria-hidden className={cn("absolute inset-0 -z-10", leaf.gradient)} />
      <div aria-hidden className="pattern-dots pattern-fade absolute inset-y-0 right-0 -z-10 w-2/3 opacity-70" />
      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">Club impact</p>
          <h2 id="impact-title" className="mt-2 font-display text-[1.75rem] leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
            {impact.hours > 0 ? (
              <>
                Together we&apos;ve served{" "}
                <span className="whitespace-nowrap text-leaf-ink tabular-nums">
                  {formatHours(impact.hours)} {impact.hours === 1 ? "hour" : "hours"}
                </span>
              </>
            ) : (
              <>Our club&apos;s first service hours start with you</>
            )}
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-[0.9375rem]">
            {impact.hours > 0
              ? `Approved service by Civic Voices members with ${plural(impact.organizations, "organization")}. No names, no rankings — just what we did together.`
              : "When the club advisor approves members' hours, our shared total grows here. No names, no rankings — just what we do together."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end">
          <Emoji name="people-hugging" size={76} decorative priority className="drop-shadow-[0_10px_14px_rgb(16_40_63/0.18)]" />
          {mine && (
            <Link
              href="/volunteer/hours"
              className="group/mine inline-flex items-center gap-2 rounded-full bg-card/90 px-3.5 py-2 text-sm font-medium shadow-xs ring-1 ring-foreground/10 transition-colors outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span>
                You: <strong className="font-semibold tabular-nums">{formatHours(mine.approvedHours)}</strong> approved
                {mine.pendingCount > 0 && <span className="text-muted-foreground"> · {mine.pendingCount} waiting</span>}
              </span>
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover/mine:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
