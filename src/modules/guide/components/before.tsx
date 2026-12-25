import { Info } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import type { GuideChapter, GuideSection } from "../types";

/** What someone who opens a topic directly has to know first: where its steps start, and what has to wait for a parent's permission. */
export function Before({ chapter, section, className }: { chapter?: GuideChapter; section?: GuideSection; className?: string }) {
  const texts = [
    section?.before ?? chapter?.before,
    section?.under13 &&
      `Are you under 13? You can ${section.under13} once ${CLUB.advisor.name} has the permission of a parent or guardian. [How that works](/guide/visitors/join#under-13)`,
  ].filter((text) => !!text);
  if (texts.length === 0) return null;
  return (
    <div className={cn("flex break-inside-avoid gap-3 rounded-2xl bg-muted/60 px-4 py-3.5 text-muted-foreground sm:px-5", className)}>
      <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-teal-ink" />
      <div className="min-w-0 space-y-2">
        {texts.map((text) => (
          <Markdown key={text} source={text!} size="sm" className="[&>*]:my-0" />
        ))}
      </div>
    </div>
  );
}
