import { Ban, Check, Eye, Globe, HandHeart, Hourglass, Lock, PencilLine, Ticket } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { EVENT_AUDIENCE_META, EVENT_KIND_META, IDEA_OUTCOME_META, type EventAudience, type EventKind, type IdeaOutcome } from "../constants";
import type { EventPhase } from "../service";

const PILL = "inline-flex h-6 w-fit max-w-full shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** Where an event is in its life. `label` is usually `phaseLabel(event, now)`, e.g. "In 6 days". */
export function PhasePill({ phase, label, className }: { phase: EventPhase; label: string; className?: string }) {
  if (phase === "draft") {
    return (
      <span className={cn(PILL, "bg-ink-soft text-foreground ring-1 ring-ink/15 ring-inset", className)}>
        <PencilLine aria-hidden className="size-3.5" />
        {label}
      </span>
    );
  }
  if (phase === "cancelled") {
    return (
      <span className={cn(PILL, "bg-coral-soft text-coral-ink ring-1 ring-coral/30 ring-inset", className)}>
        <Ban aria-hidden className="size-3.5" />
        {label}
      </span>
    );
  }
  if (phase === "live") {
    return (
      <span className={cn(PILL, "bg-leaf-strong text-on-leaf", className)}>
        <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
        {label}
      </span>
    );
  }
  return (
    <span
      className={cn(
        PILL,
        phase === "today" ? "bg-sun-strong text-on-sun" : phase === "ended" ? "bg-muted text-muted-foreground" : "bg-muted text-foreground",
        className,
      )}
    >
      {label}
    </span>
  );
}

export function KindPill({ kind, tone, className }: { kind: EventKind; tone: Tone; className?: string }) {
  return <span className={cn(PILL, toneClasses(tone).soft, className)}>{EVENT_KIND_META[kind].label}</span>;
}

export function AudiencePill({ audience, className }: { audience: EventAudience; className?: string }) {
  const Icon = audience === "public" ? Globe : Lock;
  return (
    <span className={cn(PILL, audience === "public" ? "bg-sky-soft text-sky-ink" : "bg-muted text-muted-foreground", className)}>
      <Icon aria-hidden className="size-3.5" />
      {EVENT_AUDIENCE_META[audience].label}
    </span>
  );
}

/** The viewer's own sign-up: "You're signed up" or "Number 2 on the waitlist". */
export function MySignUpPill({ mine, className }: { mine: { status: "registered" | "waitlisted"; position: number | null }; className?: string }) {
  return mine.status === "registered" ? (
    <span className={cn(PILL, "bg-leaf-soft text-leaf-ink", className)}>
      <Check aria-hidden className="size-3.5" />
      You&apos;re signed up
    </span>
  ) : (
    <span className={cn(PILL, "bg-sun-soft text-sun-ink", className)}>
      <Hourglass aria-hidden className="size-3.5" />
      {mine.position ? `Number ${mine.position} on the waitlist` : "On the waitlist"}
    </span>
  );
}

export function HelpingPill({ roles, className }: { roles: string[]; className?: string }) {
  if (roles.length === 0) return null;
  return (
    <span className={cn(PILL, "bg-grape-soft text-grape-ink", className)}>
      <HandHeart aria-hidden className="size-3.5" />
      <span className="truncate">Helping: {roles.join(", ")}</span>
    </span>
  );
}

export function CheckInPill({ className }: { className?: string }) {
  return (
    <span className={cn(PILL, "bg-sun-strong text-on-sun", className)}>
      <Ticket aria-hidden className="size-3.5" />
      Check-in open
    </span>
  );
}

export function AttendedPill({ className }: { className?: string }) {
  return (
    <span className={cn(PILL, "bg-leaf-soft text-leaf-ink", className)}>
      <Check aria-hidden className="size-3.5" />
      You were there
    </span>
  );
}

export function PreviewPill({ className }: { className?: string }) {
  return (
    <span className={cn(PILL, "bg-ink-soft text-foreground", className)}>
      <Eye aria-hidden className="size-3.5" />
      Preview
    </span>
  );
}

export function OutcomePill({ outcome, className }: { outcome: IdeaOutcome; className?: string }) {
  const meta = IDEA_OUTCOME_META[outcome];
  return <span className={cn(PILL, toneClasses(meta.tone).soft, className)}>{meta.label}</span>;
}

/** The event's emoji on its color, for cards and headers. Decorative. */
export function EventArt({ emoji, tone, size = "md", className }: { emoji: string; tone: Tone; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden",
        toneClasses(tone).softBg,
        size === "sm" ? "size-12 rounded-xl" : size === "md" ? "size-20 rounded-2xl" : "size-32 rounded-3xl",
        className,
      )}
    >
      <span className="pattern-dots pattern-fade absolute inset-0 opacity-60" />
      <Emoji name={emoji} size={size === "sm" ? 28 : size === "md" ? 48 : 76} decorative className="relative -rotate-6" />
    </span>
  );
}
