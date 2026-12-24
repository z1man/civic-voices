import { ClipboardCheck, Clock3, EyeOff, PenLine, Send, type LucideIcon } from "lucide-react";
import type { ContentStatus } from "@/lib/moderation/types";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { GENRE_META, type WritingGenre, type WritingStage } from "../constants";

/** Kind of writing, in the color of that kind. */
export function GenreChip({ genre, className }: { genre: WritingGenre; className?: string }) {
  const meta = GENRE_META[genre];
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap", toneClasses(meta.tone).soft, className)}>
      {meta.label}
    </span>
  );
}

type Chip = { label: string; Icon: LucideIcon; className: string };

const STAGE_CHIPS: Record<WritingStage, Chip> = {
  drafting: { label: "Draft", Icon: PenLine, className: "bg-muted text-muted-foreground ring-foreground/10" },
  sharing: { label: "With readers", Icon: Send, className: "bg-sky-soft text-sky-ink ring-sky/35" },
  finished: { label: "Finished", Icon: ClipboardCheck, className: "bg-leaf-soft text-leaf-ink ring-leaf/30" },
};

const SHARE_CHIPS: Record<Exclude<ContentStatus, "published">, Chip> = {
  pending: { label: "Waiting for approval", Icon: Clock3, className: "bg-sun-soft text-sun-ink ring-sun/50" },
  hidden: { label: "Hidden by a moderator", Icon: EyeOff, className: "bg-coral-soft text-coral-ink ring-coral/35" },
  rejected: { label: "Not approved", Icon: EyeOff, className: "bg-coral-soft text-coral-ink ring-coral/35" },
};

/** Where a piece is: icon and text, never color alone. */
export function StageChip({ stage, shareStatus, className }: { stage: WritingStage; shareStatus: ContentStatus | null; className?: string }) {
  const chip = stage === "sharing" && shareStatus && shareStatus !== "published" ? SHARE_CHIPS[shareStatus] : STAGE_CHIPS[stage];
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        chip.className,
        className,
      )}
    >
      <chip.Icon aria-hidden className="size-3.5" />
      {chip.label}
    </span>
  );
}
