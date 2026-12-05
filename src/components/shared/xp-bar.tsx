import { XpProgress, type XpProgressProps } from "@/components/shared/xp-progress";
import { levelForXp } from "@/lib/economy";

export type XpBarProps = Omit<XpProgressProps, "level" | "xpIntoLevel" | "xpForNextLevel"> & {
  /** Total XP (e.g. `stats.xp` from `getStats()`). */
  xp: number;
};

/**
 * Level + XP progress bar computed with `levelForXp`. **Server Component only** (it imports
 * `@/lib/economy`). In client components render `<XpProgress>` with precomputed values.
 *
 *   const stats = await getStats(user.id);
 *   <XpBar xp={stats.xp} />
 */
export function XpBar({ xp, ...props }: XpBarProps) {
  const l = levelForXp(xp);
  return <XpProgress level={l.level} xpIntoLevel={l.xpIntoLevel} xpForNextLevel={l.xpForNextLevel} {...props} />;
}
