import { CircleCheck, CircleX, Clock3, MessageSquareText, PenLine, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { BLOG_STATUS_META, type BlogPostStatus } from "../constants";

const STYLES: Record<BlogPostStatus, { className: string; Icon: LucideIcon }> = {
  draft: { className: "bg-ink-soft text-foreground ring-ink/15", Icon: PenLine },
  in_review: { className: "bg-sun-soft text-sun-ink ring-sun/50", Icon: Clock3 },
  changes_requested: { className: "bg-coral-soft text-coral-ink ring-coral/35", Icon: MessageSquareText },
  published: { className: "bg-leaf-soft text-leaf-ink ring-leaf/30", Icon: CircleCheck },
  declined: { className: "bg-muted text-muted-foreground ring-foreground/10", Icon: CircleX },
};

/** Editorial status pill (icon + text, never color alone). */
export function BlogStatusBadge({ status, className }: { status: BlogPostStatus; className?: string }) {
  const { className: styles, Icon } = STYLES[status];
  return (
    <span
      data-slot="blog-status"
      data-status={status}
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        styles,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {BLOG_STATUS_META[status].label}
    </span>
  );
}
