// Même formule que public.level_for_xp() côté base :
// il faut 50·n·(n-1) XP pour atteindre le niveau n (100, 300, 600, 1000…)
export const xpForLevel = (level: number) => 50 * level * (level - 1);

export function levelForXp(xp: number) {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * Math.max(xp, 0))) / 2));
}

export function levelProgress(xp: number) {
  const level = levelForXp(xp);
  const lo = xpForLevel(level);
  const hi = xpForLevel(level + 1);
  return { level, current: xp - lo, needed: hi - lo, toNext: hi - xp, ratio: (xp - lo) / (hi - lo) };
}
