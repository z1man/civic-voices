import { CircleCheck, CircleX, Clock3, EyeOff } from "lucide-react";
import { CONTENT_STATUS_LABELS, type ContentStatus } from "@/lib/moderation/types";
import { cn } from "@/lib/utils";

const STYLES: Record<ContentStatus, { className: string; Icon: typeof Clock3 }> = {
  pending: { className: "bg-sun-soft text-sun-ink ring-sun/50", Icon: Clock3 },
  published: { className: "bg-leaf-soft text-leaf-ink ring-leaf/30", Icon: CircleCheck },
  hidden: { className: "bg-ink-soft text-muted-foreground ring-ink/15", Icon: EyeOff },
  rejected: { className: "bg-coral-soft text-coral-ink ring-coral/35", Icon: CircleX },
};

export type StatusBadgeProps = {
  status: ContentStatus;
  /** Override the label (defaults to CONTENT_STATUS_LABELS, e.g. "Awaiting approval"). */
  label?: string;
  className?: string;
};

/**
 * Moderation status pill for user-generated content. Icon + text, never color alone.
 * Typical use: show it to the author/moderators when `status !== "published"`.
 *
 *   {post.status !== "published" && <StatusBadge status={post.status} />}
 */
export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const { className: styles, Icon } = STYLES[status];
  return (
    <span
      data-slot="status-badge"
      data-status={status}
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        styles,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {label ?? CONTENT_STATUS_LABELS[status]}
    </span>
  );
}
