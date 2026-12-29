import React from 'react';
import { Award } from 'lucide-react';
import { RankConfig } from '../db/types';
import { formatNumber } from '../lib/dates';

interface RankUpModalProps {
  rank: RankConfig | null;
  lifetimeXp: number;
  onClose: () => void;
}

export const RankUpModal: React.FC<RankUpModalProps> = ({ rank, lifetimeXp, onClose }) => {
  if (!rank) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Rank Unlocked"
    >
      <div
        className="absolute inset-0 bg-black/85 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-neutral-300 bg-white p-8 text-center text-neutral-950 shadow-2xl dark:border-[#303030] dark:bg-[#141414] dark:text-white animate-modal-in">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-[#303030] dark:bg-[#1C1C1C]">
          <Award className="h-8 w-8 text-neutral-950 dark:text-white" strokeWidth={1.75} />
        </div>

        <p className="mt-6 font-mono text-xs tracking-widest text-neutral-500 dark:text-[#999999]">
          Rank Unlocked · Level {String(rank.level).padStart(2, '0')}
        </p>

        <h2 className="mt-2 text-3xl font-bold tracking-tight text-neutral-950 dark:text-white">
          {rank.name}
        </h2>

        <div className="mx-auto my-5 h-px w-24 origin-center bg-neutral-950 dark:bg-white animate-rank-beam" />

        <p className="font-mono text-sm tabular-nums text-neutral-600 dark:text-[#999999]">
          Lifetime XP: {formatNumber(lifetimeXp)}
        </p>
        <p className="mt-2 text-xs text-neutral-500 dark:text-[#666666]">
          Recorded permanently in your achievements log.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-7 h-12 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
