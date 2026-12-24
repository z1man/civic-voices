import { Ban, BookmarkCheck, CircleDashed, Clock, Lock, PenLine, RotateCcw, TriangleAlert, type LucideIcon } from "lucide-react";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import {
  ASSIGNMENT_KIND_META,
  ATTENDANCE_META,
  CLASS_STATUS_META,
  type AssignmentKind,
  type AssignmentStatus,
  type AttendanceStatus,
  type ClassStatus,
} from "../../constants";
import type { SessionPhase } from "../../service";
import { STAFF_WORK_META, type StaffWorkState } from "../logic";

export type PillProps = {
  tone?: Tone;
  icon?: LucideIcon;
  /** Solid instead of tinted, for the one thing on a page that is happening now. */
  strong?: boolean;
  className?: string;
  children: React.ReactNode;
};

export function Pill({ tone: name = "ink", icon: Icon, strong = false, className, children }: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        strong ? tone(name).strong : name === "ink" ? "bg-muted text-muted-foreground" : tone(name).soft,
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {children}
    </span>
  );
}

export function ClassStatusPill({ status }: { status: ClassStatus }) {
  const meta = CLASS_STATUS_META[status];
  return (
    <Pill tone={meta.tone} icon={status === "draft" ? CircleDashed : status === "archived" ? Lock : undefined}>
      {meta.label}
    </Pill>
  );
}

const PHASE: Record<SessionPhase, Omit<PillProps, "children"> & { label: string }> = {
  live: { label: "Live now", tone: "leaf", strong: true },
  soon: { label: "Starting soon", tone: "leaf" },
  upcoming: { label: "Coming up", tone: "sky" },
  ended: { label: "Ended" },
  cancelled: { label: "Cancelled", tone: "coral", icon: Ban },
};

/** `label` replaces the default words, for example with "Tomorrow at 4:30 PM". */
export function SessionPill({ phase, label }: { phase: SessionPhase; label?: string }) {
  const { label: fallback, ...pill } = PHASE[phase];
  return (
    <Pill {...pill}>
      {phase === "live" && <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />}
      {label ?? fallback}
    </Pill>
  );
}

const WORK_ICONS: Partial<Record<StaffWorkState, LucideIcon>> = {
  missing: TriangleAlert,
  late: Clock,
  graded: PenLine,
  returned: BookmarkCheck,
  taken_back: RotateCcw,
};

/** `missing` adds a second pill to work that was taken back and is past due now. */
export function WorkPill({ state, missing = false }: { state: StaffWorkState; missing?: boolean }) {
  const meta = STAFF_WORK_META[state];
  return (
    <>
      <Pill tone={meta.tone} icon={WORK_ICONS[state]}>
        {meta.label}
      </Pill>
      {missing && state !== "missing" && <WorkPill state="missing" />}
    </>
  );
}

const ASSIGNMENT_STATUS: Record<AssignmentStatus, Omit<PillProps, "children"> & { label: string }> = {
  draft: { label: "Draft", icon: CircleDashed },
  published: { label: "Open", tone: "leaf" },
  closed: { label: "Closed", tone: "sun", icon: Lock },
};

export function AssignmentStatusPill({ status }: { status: AssignmentStatus }) {
  const { label, ...pill } = ASSIGNMENT_STATUS[status];
  return <Pill {...pill}>{label}</Pill>;
}

export function KindPill({ kind }: { kind: AssignmentKind }) {
  const meta = ASSIGNMENT_KIND_META[kind];
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
}

export function AttendancePill({ status }: { status: AttendanceStatus | null }) {
  return status ? <Pill tone={ATTENDANCE_META[status].tone}>{ATTENDANCE_META[status].label}</Pill> : <Pill>Not marked</Pill>;
}
