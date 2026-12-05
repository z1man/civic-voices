import { LevelMedallion, type LevelMedallionProps } from "@/components/shared/xp-progress";
import { levelForXp } from "@/lib/economy";

export type LevelBadgeProps = Omit<LevelMedallionProps, "level"> & {
  /** Total XP — the level is computed with `levelForXp`. */
  xp?: number;
  /** Or pass a level directly. */
  level?: number;
};

/**
 * Level medallion. **Server Component only** (it imports `@/lib/economy`). In client components use
 * `<LevelMedallion level={…} />` from `@/components/shared/xp-progress`.
 *
 *   <LevelBadge xp={stats.xp} size="lg" />
 */
export function LevelBadge({ xp, level, ...props }: LevelBadgeProps) {
  const resolved = level ?? levelForXp(xp ?? 0).level;
  return <LevelMedallion level={resolved} {...props} />;
}
