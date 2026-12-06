import Link from "next/link";
import { CircleCheck, GraduationCap, Sparkles } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import type { Role } from "@/lib/auth/types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { QA_TAG_META, type QaTag } from "../constants";
import { highlightParts } from "../service";

const PILL = "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap";

/** Topic pill with its Fluent emoji; becomes a filter link when `href` is given. */
export function TagPill({ tag, href, className }: { tag: QaTag; href?: string; className?: string }) {
  const meta = QA_TAG_META[tag];
  const t = tone(meta.tone);
  const content = (
    <>
      <Emoji name={meta.emoji} size={14} decorative />
      {meta.label}
    </>
  );
  if (!href) return <span className={cn(PILL, t.soft, className)}>{content}</span>;
  return (
    <Link
      href={href}
      className={cn(PILL, t.soft, "relative z-10 outline-none transition-[filter] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 dark:hover:brightness-110", className)}
    >
      <span className="sr-only">Topic: </span>
      {content}
    </Link>
  );
}

/** "Advisor" marker: the asker asked the advisor (or the advisor has answered). */
export function AdvisorMarker({ answered = false, className }: { answered?: boolean; className?: string }) {
  return (
    <span
      title={answered ? "The advisor answered this question" : "The asker asked the advisor to weigh in"}
      className={cn(PILL, "bg-teal-soft text-teal-ink ring-1 ring-teal/25 ring-inset", className)}
    >
      <GraduationCap aria-hidden className="size-3.5" />
      {answered ? "Advisor answered" : "Advisor"}
    </span>
  );
}

export function AcceptedMarker({ className }: { className?: string }) {
  return (
    <span className={cn(PILL, "bg-leaf-soft text-leaf-ink ring-1 ring-leaf/30 ring-inset", className)}>
      <CircleCheck aria-hidden className="size-3.5" />
      Accepted answer
    </span>
  );
}

/** Byline badge for staff answers: admins are the club's advisor, leaders are student leaders. */
export function AuthorRoleBadge({ role, className }: { role: Role; className?: string }) {
  if (role === "admin") {
    return (
      <span className={cn(PILL, "bg-teal-strong text-on-teal", className)}>
        <GraduationCap aria-hidden className="size-3.5" />
        Advisor
      </span>
    );
  }
  if (role === "leader") {
    return (
      <span className={cn(PILL, "bg-sun-soft text-sun-ink ring-1 ring-sun/50 ring-inset", className)}>
        <Sparkles aria-hidden className="size-3.5" />
        Student leader
      </span>
    );
  }
  return null;
}

/** Text with search matches wrapped in <mark>. */
export function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  return (
    <>
      {highlightParts(text, query).map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-[3px] bg-sun/40 px-0.5 text-inherit dark:bg-sun/30">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
