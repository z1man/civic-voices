/**
 * Level curve (pure, client-safe). Re-exported by `@/lib/economy`; import from here in Client
 * Components (`@/lib/economy` is server-only).
 */

/** Level n starts at 50 * (n-1) * n XP: L1=0, L2=100, L3=300, L4=600, L5=1000, ... */
export function levelForXp(xp: number): { level: number; xpIntoLevel: number; xpForNextLevel: number; progress: number } {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (50 * level * (level + 1) <= safe) level++;
  const start = 50 * (level - 1) * level;
  const next = 50 * level * (level + 1);
  const xpForNextLevel = next - start;
  const xpIntoLevel = safe - start;
  return { level, xpIntoLevel, xpForNextLevel, progress: xpForNextLevel ? xpIntoLevel / xpForNextLevel : 0 };
}

/** Total XP at which `level` starts. */
export function xpForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return 50 * (n - 1) * n;
}
