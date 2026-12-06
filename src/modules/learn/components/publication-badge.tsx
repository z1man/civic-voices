import { CheckCircle2, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicationStatus } from "../types";

export function PublicationBadge({ status }: { status: PublicationStatus }) {
  const published = status === "published";
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", published ? "bg-leaf-soft text-leaf-ink" : "bg-sun-soft text-sun-ink")}>
    {published ? <CheckCircle2 aria-hidden className="size-3.5" /> : <PencilLine aria-hidden className="size-3.5" />}
    {published ? "Published" : "Draft"}
  </span>;
}
