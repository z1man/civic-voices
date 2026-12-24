import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { ExploreGroup } from "../service";
import { HubCard } from "./hub-section";

/** Every space the member can open, grouped like the sidebar: one card per group, one row per space. */
export function ExploreGrid({ groups }: { groups: ExploreGroup[] }) {
  return (
    <div className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
      {groups.map((group) => (
        <HubCard key={group.id} className="p-0">
          <h3 id={`explore-${group.id}`} className="border-b border-border/70 px-5 py-3 font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {group.label}
          </h3>
          <ul aria-labelledby={`explore-${group.id}`} className="p-2">
            {group.tiles.map((tile) => (
              <li key={tile.href}>
                <Link
                  href={tile.href}
                  className="group flex items-center gap-3 rounded-lg px-3 py-2.5 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", toneClasses(tile.tone).softBg)}>
                    <Emoji name={tile.emoji} size={24} decorative />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] leading-snug font-semibold">{tile.label}</span>
                    <span className="block text-xs leading-snug text-muted-foreground">{tile.description}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </HubCard>
      ))}
    </div>
  );
}
