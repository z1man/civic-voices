import { Ban, Check, CircleHelp, Sparkles, Ticket, X } from "lucide-react";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { RSVP_META, type RsvpResponse } from "../constants";
import type { MeetingPhase } from "../service";

const PILL = "inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** Status pill for a meeting's phase. `label` replaces the default text (e.g. a countdown). */
export function PhasePill({ phase, label, className }: { phase: MeetingPhase; label?: string; className?: string }) {
  if (phase === "cancelled") {
    return (
      <span className={cn(PILL, "bg-coral-soft text-coral-ink ring-1 ring-coral/30", className)}>
        <Ban aria-hidden className="size-3.5" />
        {label ?? "Cancelled"}
      </span>
    );
  }
  if (phase === "live") {
    return (
      <span className={cn(PILL, "bg-leaf-strong text-on-leaf", className)}>
        <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
        {label ?? "Happening now"}
      </span>
    );
  }
  if (phase === "ended") return <span className={cn(PILL, "bg-muted text-muted-foreground", className)}>{label ?? "Ended"}</span>;
  return (
    <span className={cn(PILL, phase === "today" ? "bg-coral-strong text-on-coral" : "bg-coral-soft text-coral-ink", className)}>
      {label ?? (phase === "today" ? "Today" : "Coming up")}
    </span>
  );
}

export function SpecialPill({ className }: { className?: string }) {
  return (
    <span className={cn(PILL, "bg-grape-soft text-grape-ink", className)}>
      <Sparkles aria-hidden className="size-3.5" />
      Special meeting
    </span>
  );
}

export function CheckInOpenPill({ className }: { className?: string }) {
  return (
    <span className={cn(PILL, "bg-sun-strong text-on-sun", className)}>
      <Ticket aria-hidden className="size-3.5" />
      Check-in open
    </span>
  );
}

const RSVP_ICON = { going: Check, maybe: CircleHelp, not_going: X } as const;

/** The viewer's own RSVP ("You're going"), or a neutral label for staff lists (`mine={false}`). */
export function RsvpPill({ response, mine = true, className }: { response: RsvpResponse; mine?: boolean; className?: string }) {
  const meta = RSVP_META[response];
  const Icon = RSVP_ICON[response];
  return (
    <span className={cn(PILL, tone(meta.tone).soft, className)}>
      <Icon aria-hidden className="size-3.5" />
      {mine ? meta.mine : meta.label}
    </span>
  );
}

/** "Attended" (with a check) or a quiet "Not checked in" — never conveyed by color alone. */
export function AttendedPill({ attended, className }: { attended: boolean; className?: string }) {
  return attended ? (
    <span className={cn(PILL, "bg-leaf-soft text-leaf-ink", className)}>
      <Check aria-hidden className="size-3.5" />
      Attended
    </span>
  ) : (
    <span className={cn(PILL, "bg-muted text-muted-foreground", className)}>Not checked in</span>
  );
}
