import { Emoji } from "@/components/shared/emoji";
import { ToneTile } from "@/components/shared/tone-tile";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { ExploreGroup, ExploreTile } from "../service";

/** Static (non-link) tile for a module that hasn't opened yet — same shape as a small ToneTile. */
function ComingSoonTile({ tile, className }: { tile: ExploreTile; className?: string }) {
  const t = toneClasses(tile.tone);
  return (
    <div
      data-slot="coming-soon-tile"
      className={cn(
        "relative isolate flex min-h-28 flex-col justify-between overflow-hidden rounded-xl bg-card p-4 text-card-foreground shadow-xs ring-1 ring-foreground/8",
        className,
      )}
    >
      <span aria-hidden className={cn("absolute inset-0 -z-10 opacity-60", t.gradient)} />
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-muted px-2 py-0.5 text-[0.625rem] font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase ring-1 ring-foreground/8 ring-inset">
          Coming soon
        </span>
        <Emoji name={tile.emoji} size={36} decorative className="-mt-1 -mr-1 shrink-0 rotate-6 opacity-80 saturate-[0.85]" />
      </div>
      <div className="mt-3 space-y-1">
        <h3 className="font-display text-base font-semibold tracking-tight text-foreground/85">{tile.label}</h3>
        <p className="line-clamp-2 text-xs text-muted-foreground">{tile.description}</p>
      </div>
    </div>
  );
}

/**
 * Every APP_NAV module the member can open, grouped like the sidebar. Live modules are links;
 * modules that haven't shipped yet (see `BUILT_MODULES`) show as calm "Coming soon" tiles.
 */
export function ExploreGrid({ groups }: { groups: ExploreGroup[] }) {
  return (
    <div className="space-y-7">
      {groups.map((group) => (
        <div key={group.id}>
          <p id={`explore-${group.id}`} className="mb-3 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {group.label}
          </p>
          <ul
            aria-labelledby={`explore-${group.id}`}
            className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] sm:gap-4"
          >
            {group.tiles.map((tile) => (
              <li key={tile.href} className="flex">
                {tile.built ? <ToneTile item={tile} size="sm" className="w-full" /> : <ComingSoonTile tile={tile} className="w-full" />}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
