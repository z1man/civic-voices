import { Archive, CalendarClock, CircleCheck, ClipboardCheck, Globe, LockKeyhole, PenLine, Pin, TimerOff, Users, type LucideIcon } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import {
  AUDIENCE_META,
  CATEGORY_META,
  PHASE_META,
  type AnnouncementAudience,
  type AnnouncementCategory,
  type AnnouncementPhase,
} from "../constants";

const PILL = "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap";
const QUIET = "bg-muted text-muted-foreground";

function Pill({ icon: Icon, className, children }: { icon: LucideIcon; className: string; children: React.ReactNode }) {
  return (
    <span className={cn(PILL, className)}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {children}
    </span>
  );
}

export function CategoryBadge({ category, className }: { category: AnnouncementCategory; className?: string }) {
  const meta = CATEGORY_META[category];
  return (
    <span className={cn(PILL, tone(meta.tone).soft, className)}>
      <Emoji name={meta.emoji} size={14} decorative />
      {meta.label}
    </span>
  );
}

const AUDIENCE_STYLES: Record<AnnouncementAudience, { icon: LucideIcon; className: string }> = {
  public: { icon: Globe, className: "bg-sky-soft text-sky-ink" },
  members: { icon: Users, className: QUIET },
  leaders: { icon: LockKeyhole, className: "bg-grape-soft text-grape-ink" },
};

export const AUDIENCE_ICONS: Record<AnnouncementAudience, LucideIcon> = { public: Globe, members: Users, leaders: LockKeyhole };

/** Who can see it: "Public", "Members" or "Leaders only". */
export function AudienceBadge({ audience }: { audience: AnnouncementAudience }) {
  return <Pill {...AUDIENCE_STYLES[audience]}>{audience === "leaders" ? "Leaders only" : AUDIENCE_META[audience].label}</Pill>;
}

const PHASE_STYLES: Record<AnnouncementPhase, { icon: LucideIcon; className: string }> = {
  draft: { icon: PenLine, className: "bg-ink-soft text-foreground" },
  scheduled: { icon: CalendarClock, className: "bg-sun-soft text-sun-ink" },
  live: { icon: CircleCheck, className: "bg-leaf-soft text-leaf-ink" },
  expired: { icon: TimerOff, className: QUIET },
  archived: { icon: Archive, className: QUIET },
};

/** Draft, Scheduled, Published, Expired or Archived (icon and text, never color alone). */
export function PhaseBadge({ phase }: { phase: AnnouncementPhase }) {
  return <Pill {...PHASE_STYLES[phase]}>{PHASE_META[phase].label}</Pill>;
}

export function PinnedBadge() {
  return (
    <Pill icon={Pin} className="bg-coral-soft text-coral-ink">
      Pinned
    </Pill>
  );
}

/** Whether the reader still has to confirm a post that asks for it. */
export function ConfirmationBadge({ confirmed }: { confirmed: boolean }) {
  return confirmed ? (
    <Pill icon={ClipboardCheck} className="bg-leaf-soft text-leaf-ink">
      You confirmed this
    </Pill>
  ) : (
    <Pill icon={ClipboardCheck} className="bg-sun-soft text-sun-ink ring-1 ring-sun/50 ring-inset">
      Please confirm
    </Pill>
  );
}

/** Dot before the title of something the member hasn't opened yet, announced as "Unread". */
export function UnreadDot({ className }: { className?: string }) {
  return (
    <>
      <span aria-hidden data-slot="unread-dot" className={cn("mr-2 inline-block size-2.5 rounded-full bg-coral align-[0.05em]", className)} />
      <span className="sr-only">Unread: </span>
    </>
  );
}
