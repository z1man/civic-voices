import { CircleCheck, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";

/** Published or draft: icon and text, never color alone. */
export function CollectionStatus({ published }: { published: boolean }) {
  const Icon = published ? CircleCheck : PencilLine;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        published ? "bg-leaf-soft text-leaf-ink ring-leaf/30" : "bg-muted text-muted-foreground ring-foreground/10",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {published ? "Published" : "Draft"}
    </span>
  );
}
