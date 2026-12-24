import { CheckCircle2, Globe, LockKeyhole, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicationStatus } from "../types";

const BADGE = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";

export function PublicationBadge({ status }: { status: PublicationStatus }) {
  const published = status === "published";
  return <span className={cn(BADGE, published ? "bg-leaf-soft text-leaf-ink" : "bg-sun-soft text-sun-ink")}>
    {published ? <CheckCircle2 aria-hidden className="size-3.5" /> : <PencilLine aria-hidden className="size-3.5" />}
    {published ? "Published" : "Draft"}
  </span>;
}

/** Who a course is for once it's published, in the same words and colors as events. */
export function AudienceBadge({ listed }: { listed: boolean }) {
  return <span className={cn(BADGE, listed ? "bg-sky-soft text-sky-ink" : "bg-muted text-muted-foreground")}>
    {listed ? <Globe aria-hidden className="size-3.5" /> : <LockKeyhole aria-hidden className="size-3.5" />}
    {listed ? "Public" : "Members only"}
  </span>;
}
