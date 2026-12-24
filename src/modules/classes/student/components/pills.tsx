import {
  Ban,
  Check,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Clock3,
  Lock,
  MessageSquareText,
  Minus,
  PenLine,
  X,
  type LucideIcon,
} from "lucide-react";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { ATTENDANCE_META, type AttendanceStatus } from "../../constants";
import { WORK_STATE_META, type WorkState } from "../../service";
import type { SessionSummary } from "../queries";

/** A small toned label. Always text, usually with an icon: color never carries the meaning alone. */
export function Pill({ tone: name, icon: Icon, className, children }: { tone?: Tone; icon?: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        name ? tone(name).soft : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />}
      {children}
    </span>
  );
}

const WORK_ICONS: Record<WorkState, LucideIcon> = {
  todo: CircleDashed,
  draft: PenLine,
  missing: CircleAlert,
  turned_in: CircleCheck,
  late: Clock3,
  returned: MessageSquareText,
  closed: Lock,
};

/** Where the student stands on an assignment: "Missing", "Draft saved", "Returned"… */
export function WorkStatePill({ state, className }: { state: WorkState; className?: string }) {
  const { label, tone: name } = WORK_STATE_META[state];
  return (
    <Pill tone={name} icon={WORK_ICONS[state]} className={className}>
      {label}
    </Pill>
  );
}

const ATTENDANCE_ICONS: Record<AttendanceStatus, LucideIcon> = { present: Check, late: Clock3, excused: Minus, absent: X };

export function AttendancePill({ status, className }: { status: AttendanceStatus; className?: string }) {
  const { label, tone: name } = ATTENDANCE_META[status];
  return (
    <Pill tone={name} icon={ATTENDANCE_ICONS[status]} className={className}>
      {label}
    </Pill>
  );
}

/** When a session is: "Live now", "Starting soon", "Tomorrow at 4:30 PM", "Ended", "Cancelled". */
export function PhasePill({ session, className }: { session: Pick<SessionSummary, "phase" | "phaseLabel">; className?: string }) {
  const { phase, phaseLabel: label } = session;
  if (phase === "cancelled") {
    return (
      <Pill tone="coral" icon={Ban} className={className}>
        {label}
      </Pill>
    );
  }
  if (phase === "live" || phase === "soon") {
    return (
      <Pill className={cn(phase === "live" ? "bg-leaf-strong text-on-leaf" : "bg-sun-strong text-on-sun", className)}>
        <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
        {label}
      </Pill>
    );
  }
  return (
    <Pill tone={phase === "upcoming" ? "grape" : undefined} className={className}>
      {label}
    </Pill>
  );
}
