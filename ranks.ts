import { RankConfig } from '../db/types';

export const DEFAULT_RANKS: RankConfig[] = [
  { level: 1, name: 'ROOKIE', minXp: 0 },
  { level: 2, name: 'DISCIPLINED', minXp: 500 },
  { level: 3, name: 'CONSISTENT', minXp: 1500 },
  { level: 4, name: 'ADVANCED', minXp: 3500 },
  { level: 5, name: 'PROFESSIONAL', minXp: 7000 },
  { level: 6, name: 'ELITE', minXp: 12000 },
  { level: 7, name: 'TOP 1%', minXp: 20000 },
];

export interface RankProgress {
  currentRank: RankConfig;
  nextRank: RankConfig | null;
  progressPercent: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  xpRemaining: number;
  isMaxRank: boolean;
}

export function normalizeRanks(ranks?: RankConfig[]): RankConfig[] {
  if (!ranks || ranks.length !== 7) return DEFAULT_RANKS;
  const valid = ranks.every(
    (r, idx) =>
      r &&
      typeof r.minXp === 'number' &&
      Number.isFinite(r.minXp) &&
      r.minXp >= 0 &&
      (idx === 0 ? r.minXp === 0 : r.minXp > ranks[idx - 1].minXp)
  );
  if (!valid) return DEFAULT_RANKS;
  return ranks.map((r, i) => ({
    level: i + 1,
    name: DEFAULT_RANKS[i].name,
    minXp: Math.floor(r.minXp),
  }));
}

export function getRankProgress(lifetimeXp: number, ranks: RankConfig[] = DEFAULT_RANKS): RankProgress {
  const safeRanks = normalizeRanks(ranks);
  const xp = Math.max(0, lifetimeXp);

  let currentIdx = 0;
  for (let i = 0; i < safeRanks.length; i++) {
    if (xp >= safeRanks[i].minXp) {
      currentIdx = i;
    } else {
      break;
    }
  }

  const currentRank = safeRanks[currentIdx];
  const nextRank = currentIdx < safeRanks.length - 1 ? safeRanks[currentIdx + 1] : null;

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      progressPercent: 100,
      xpIntoLevel: xp - currentRank.minXp,
      xpForNextLevel: 0,
      xpRemaining: 0,
      isMaxRank: true,
    };
  }

  const span = Math.max(1, nextRank.minXp - currentRank.minXp);
  const into = Math.max(0, xp - currentRank.minXp);
  const pct = Math.min(100, (into / span) * 100);

  return {
    currentRank,
    nextRank,
    progressPercent: pct,
    xpIntoLevel: into,
    xpForNextLevel: span,
    xpRemaining: Math.max(0, nextRank.minXp - xp),
    isMaxRank: false,
  };
}
