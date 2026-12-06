import { Bot } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import {
  FEEDBACK_KIND_META, FEEDBACK_STATUS_META, UPDATE_KIND_META, type FeedbackKind, type FeedbackStatus, type UpdateKind,
} from "../constants";

const pill = "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ring-1";

export function KindBadge({ kind, className }: { kind: FeedbackKind; className?: string }) {
  const meta = FEEDBACK_KIND_META[kind];
  const t = tone(meta.tone);
  return (
    <span className={cn(pill, t.soft, t.ring, className)}>
      <Emoji name={meta.emoji} size={14} decorative />
      {meta.short}
    </span>
  );
}

export function FeedbackStatusBadge({ status, className }: { status: FeedbackStatus; className?: string }) {
  const meta = FEEDBACK_STATUS_META[status];
  const t = tone(meta.tone);
  return (
    <span className={cn(pill, t.soft, t.ring, className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", t.fill)} />
      {meta.label}
    </span>
  );
}

export function UpdateKindBadge({ kind, className }: { kind: UpdateKind; className?: string }) {
  const meta = UPDATE_KIND_META[kind];
  const t = tone(meta.tone);
  return (
    <span className={cn(pill, t.soft, t.ring, className)}>
      <Emoji name={meta.emoji} size={14} decorative />
      {meta.label}
    </span>
  );
}

/** Marks anything written by the AI dev assistant. */
export function AiBadge({ label = "AI", className }: { label?: string; className?: string }) {
  return (
    <span className={cn(pill, "bg-grape-soft text-grape-ink ring-grape/40", className)}>
      <Bot aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}

export function NoticePill({ tone: name, children, className }: { tone: "sun" | "coral" | "leaf" | "ink"; children: React.ReactNode; className?: string }) {
  const t = tone(name);
  return <span className={cn(pill, t.soft, t.ring, className)}>{children}</span>;
}

/** Round "AI" avatar used next to the assistant's messages. */
export function AgentAvatar({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-grape-soft text-grape-ink ring-2 ring-grape/30", size === "sm" ? "size-8" : "size-10")}>
      <Bot className={size === "sm" ? "size-4" : "size-5"} />
    </span>
  );
}
