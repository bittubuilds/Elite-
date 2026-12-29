import React, { useMemo } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Earning, EARNING_XP_VALUE, UserStats } from '../db/types';
import { formatINR, formatNumber, formatShortDate } from '../lib/dates';

interface EarningsScreenProps {
  todayStr: string;
  earnings: Earning[];
  stats: UserStats;
  onAddEarning: () => void;
  onEditEarning: (earning: Earning) => void;
  onDeleteEarning: (earning: Earning) => void;
}

export const EarningsScreen: React.FC<EarningsScreenProps> = ({
  todayStr,
  earnings,
  stats,
  onAddEarning,
  onEditEarning,
  onDeleteEarning,
}) => {
  const todayTotal = useMemo(
    () => earnings.filter((e) => e.date === todayStr).reduce((sum, e) => sum + e.amount, 0),
    [earnings, todayStr]
  );

  const sortedEarnings = useMemo(
    () =>
      [...earnings].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
      }),
    [earnings]
  );

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-2xl">
            Earnings
          </h1>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-[#999999]">
            Every unique income entry awards {EARNING_XP_VALUE} XP in INR tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddEarning}
          className="flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          Record Earnings
        </button>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Today's Earnings</p>
          <p className="mt-1.5 truncate font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white sm:text-2xl">
            {formatINR(todayTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Lifetime Earnings</p>
          <p className="mt-1.5 truncate font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white sm:text-2xl">
            {formatINR(stats.totalLifetimeEarnings)}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Entries</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white sm:text-2xl">
            {stats.totalEarningEntries}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">XP From Earnings</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white sm:text-2xl">
            {formatNumber(stats.totalMoneyXp)}
          </p>
        </div>
      </section>

      {/* Immutable Ledger Note */}
      <p className="text-xs leading-relaxed text-neutral-500 dark:text-[#666666]">
        One unique transaction equals {EARNING_XP_VALUE} XP regardless of amount. Editing an entry never awards additional XP, and deleting an entry preserves already-awarded XP in your ledger.
      </p>

      {/* History */}
      <section className="rounded-2xl border border-neutral-200 bg-white dark:border-[#303030] dark:bg-[#141414]">
        <div className="border-b border-neutral-200 px-5 py-4 dark:border-[#242424]">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Earning History
          </h2>
        </div>

        {sortedEarnings.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-neutral-950 dark:text-white">
              No earnings recorded yet
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-[#666666]">
              Log real money earned in INR. Each unique entry unlocks {EARNING_XP_VALUE} XP.
            </p>
            <button
              type="button"
              onClick={onAddEarning}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white transition-all hover:bg-neutral-800 dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
            >
              <Plus className="h-4 w-4" />
              Record First Earning
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200 dark:divide-[#242424]">
            {sortedEarnings.map((entry) => (
              <li
                key={entry.id ?? entry.transactionId}
                className="flex items-start justify-between gap-3 px-5 py-4 transition-colors hover:bg-neutral-50 dark:hover:bg-[#181818]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                      {formatINR(entry.amount)}
                    </span>
                    <span className="truncate text-sm font-medium text-neutral-700 dark:text-[#CCCCCC]">
                      {entry.source}
                    </span>
                  </div>
                  {entry.description && (
                    <p className="mt-1 text-xs text-neutral-500 dark:text-[#999999]">
                      {entry.description}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-neutral-500 dark:text-[#666666]">
                    <span>{formatShortDate(entry.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span>+{entry.xpAwarded} XP</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.transactionId}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => onEditEarning(entry)}
                    aria-label={`Edit earning from ${entry.source}`}
                    className="flex h-11 w-10 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-950 dark:text-[#666666] dark:hover:bg-[#242424] dark:hover:text-white"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEarning(entry)}
                    aria-label={`Delete earning from ${entry.source}`}
                    className="flex h-11 w-10 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-950 dark:text-[#666666] dark:hover:bg-[#242424] dark:hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
