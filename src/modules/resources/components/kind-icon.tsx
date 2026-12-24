import { AppWindow, BookOpenText, CirclePlay, ClipboardPen, FileText, Globe, type LucideIcon } from "lucide-react";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { TOPIC_META, type ResourceKind, type ResourceTopic } from "../constants";

const ICONS: Record<ResourceKind, LucideIcon> = {
  article: FileText,
  video: CirclePlay,
  tool: AppWindow,
  template: ClipboardPen,
  guide: BookOpenText,
  website: Globe,
};

/** Icon for a resource type. Always shown next to its label. */
export function KindIcon({ kind, className }: { kind: ResourceKind; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon aria-hidden className={cn("size-4 shrink-0", className)} />;
}

/** The type icon on a tile in the topic's color. */
export function KindTile({ kind, topic, className }: { kind: ResourceKind; topic: ResourceTopic; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", tone(TOPIC_META[topic].tone).soft, className)}>
      <KindIcon kind={kind} className="size-[1.125rem]" />
    </span>
  );
}
