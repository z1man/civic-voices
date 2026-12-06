import Link from "next/link";
import { Bot, HeartHandshake } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { formatClub } from "@/lib/time";
import type { MemberUpdateView } from "../queries";
import { UpdateKindBadge } from "./badges";

/** One "You said, we did" post in the members' feed. */
export function UpdatePost({ update }: { update: MemberUpdateView }) {
  return (
    <article id={`update-${update.id}`} className="scroll-mt-24 rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-8">
      <header>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <UpdateKindBadge kind={update.kind} />
          {update.publishedAt && <time dateTime={update.publishedAt.toISOString()}>{formatClub(update.publishedAt, "MMMM d, yyyy")}</time>}
        </div>
        <h2 className="mt-3 font-display text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[1.75rem]">{update.title}</h2>
      </header>
      <Markdown source={update.body} className="mt-4" />
      {(update.linkedCount > 0 || update.authorKind === "agent") && (
        <footer className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/70 pt-4 text-sm text-muted-foreground">
          {update.linkedCount > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <HeartHandshake aria-hidden className="size-4" />
              Inspired by {update.linkedCount === 1 ? "one member's feedback" : `feedback from ${update.linkedCount} members`}
            </span>
          )}
          {update.mine.length > 0 && (
            <span className="rounded-full bg-leaf-soft px-3 py-1 font-medium text-leaf-ink">
              Including yours —{" "}
              {update.mine.map((number, index) => (
                <span key={number}>
                  {index > 0 && ", "}
                  <Link href={`/feedback/${number}`} className="underline underline-offset-4">#{number}</Link>
                </span>
              ))}
              . Thank you!
            </span>
          )}
          {update.authorKind === "agent" && (
            <span className="inline-flex items-center gap-1.5">
              <Bot aria-hidden className="size-4" />
              Drafted by the AI dev assistant, reviewed by the club team
            </span>
          )}
        </footer>
      )}
    </article>
  );
}
