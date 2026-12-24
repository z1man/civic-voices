import { SHOW_COINS } from "@/modules/registry";

type Reward = { xp: number; coins: number };

/** What a reward shows as: "+20 XP", or "+20 XP and +10 coins" once coins are in use. "" when nothing was earned. */
export function rewardText(reward: Reward): string {
  return amounts(reward, "+");
}

/** The same inside a sentence ("You earn …"): "20 XP". */
export function rewardPhrase(reward: Reward): string {
  return amounts(reward, "");
}

function amounts({ xp, coins }: Reward, sign: string): string {
  return [xp > 0 ? `${sign}${xp} XP` : null, SHOW_COINS && coins > 0 ? `${sign}${coins} coins` : null].filter(Boolean).join(" and ");
}
