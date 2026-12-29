import React from 'react';
import { ArrowUpRight, Plus, IndianRupee, BarChart3, Flame, Trophy } from 'lucide-react';
import { AppTab, DailyRecord, DAILY_COMPLETION_BONUS, RankConfig, UserStats } from '../db/types';
import { formatDisplayDate, formatINR, formatNumber, formatShortDate } from '../lib/dates';
import { getRankProgress } from '../lib/ranks';

interface DashboardScreenProps {
  todayStr: string;
  stats: UserStats;
  todayRecord: DailyRecord | undefined;
  rankThresholds: RankConfig[];
  onNavigate: (tab: AppTab) => void;
  onAddTask: () => void;
  onRecordEarning: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  todayStr,
  stats,
  todayRecord,
  rankThresholds,
  onNavigate,
  onAddTask,
  onRecordEarning,
}) => {
  const rank = getRankProgress(stats.lifetimeXp, rankThresholds);

  const totalTasks = todayRecord?.totalTasks ?? 0;
  const completedTasks = todayRecord?.completedTasks ?? 0;
  const remainingTasks = Math.max(0, totalTasks - completedTasks);
  const pct = todayRecord?.completionPercentage ?? 0;
  const provisionalXp = todayRecord?.provisionalTaskXp ?? 0;
  const awardedTaskXp = todayRecord?.awardedTaskXp ?? 0;
  const completionBonus = todayRecord?.completionBonus ?? 0;
  const todayEarnings = todayRecord?.moneyEarned ?? 0;
  const isDayComplete = todayRecord?.status === 'completed';

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Quiet command line / slogan */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-neutral-500 dark:text-[#999999]">
            {formatDisplayDate(todayStr, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-2xl">
            Build discipline. Earn your rank.
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-neutral-500 dark:text-[#999999]">
          <Flame className="h-3.5 w-3.5 text-neutral-900 dark:text-white" strokeWidth={1.75} />
          <span>{stats.currentStreak} day streak</span>
          <span aria-hidden="true">·</span>
          <span>Best {stats.longestStreak}</span>
        </div>
      </div>

      {/* Primary Focal Anchor: Rank Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414] sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs text-neutral-500 dark:text-[#999999]">
              Level {String(rank.currentRank.level).padStart(2, '0')}
              <span aria-hidden="true"> · </span>
              Current Rank
            </p>
            <h2 className="mt-1.5 text-3xl font-bold tracking-tight text-neutral-950 dark:text-white sm:text-4xl">
              {rank.currentRank.name}
            </h2>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-neutral-500 dark:text-[#999999]">Total Lifetime XP</p>
            <p className="mt-1 font-mono text-3xl font-semibold tabular-nums text-neutral-950 dark:text-white sm:text-4xl">
              {formatNumber(stats.lifetimeXp)}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-neutral-600 dark:text-[#999999]">
              {rank.isMaxRank
                ? 'Maximum rank achieved'
                : `Next rank: ${rank.nextRank?.name} (${formatNumber(rank.xpRemaining)} XP remaining)`}
            </span>
            <span className="font-medium text-neutral-950 dark:text-white">
              {rank.progressPercent.toFixed(rank.progressPercent % 1 === 0 ? 0 : 1)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-[#1C1C1C]">
            <div
              className="h-full rounded-full bg-neutral-950 transition-all duration-300 ease-out dark:bg-white"
              style={{ width: `${Math.min(100, Math.max(0, rank.progressPercent))}%` }}
            />
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onAddTask}
          className="flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-neutral-950 px-3 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Add Task</span>
        </button>
        <button
          type="button"
          onClick={onRecordEarning}
          className="flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-100 active:scale-[0.98] dark:border-[#303030] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1C1C1C]"
        >
          <IndianRupee className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Record Earnings</span>
          <span className="sm:hidden">Earnings</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('records')}
          className="flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-100 active:scale-[0.98] dark:border-[#303030] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1C1C1C]"
        >
          <BarChart3 className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">View Records</span>
          <span className="sm:hidden">Records</span>
        </button>
      </section>

      {/* Main 2-column performance grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Daily Performance Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Today's Performance
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="flex items-center gap-1 text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-950 dark:text-[#999999] dark:hover:text-white"
              >
                Open tasks
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-5 flex items-baseline justify-between">
              <p className="font-mono text-3xl font-semibold tabular-nums text-neutral-950 dark:text-white">
                {completedTasks} / {totalTasks}
              </p>
              <p className="font-mono text-sm font-medium tabular-nums text-neutral-600 dark:text-[#999999]">
                {pct.toFixed(pct % 1 === 0 ? 0 : 1)}% complete
              </p>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-[#1C1C1C]">
              <div
                className="h-full rounded-full bg-neutral-950 transition-all duration-300 ease-out dark:bg-white"
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>

            <p className="mt-3 text-xs text-neutral-500 dark:text-[#666666]">
              {totalTasks === 0
                ? 'Add your daily tasks to begin earning XP.'
                : isDayComplete
                ? 'All tasks complete. Task XP and bonus transferred to lifetime XP.'
                : `${remainingTasks} ${remainingTasks === 1 ? 'task' : 'tasks'} remaining to unlock awarded XP and the +${DAILY_COMPLETION_BONUS} XP bonus.`}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-neutral-200 pt-4 dark:border-[#242424]">
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">Remaining</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                {remainingTasks}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">
                {isDayComplete ? 'Awarded XP' : 'Provisional XP'}
              </p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                {isDayComplete ? awardedTaskXp : provisionalXp}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">Bonus</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                +{completionBonus} XP
              </p>
            </div>
          </div>
        </section>

        {/* Financial Performance Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Financial Performance
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('earnings')}
                className="flex items-center gap-1 text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-950 dark:text-[#999999] dark:hover:text-white"
              >
                Open earnings
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-5">
              <p className="text-xs text-neutral-500 dark:text-[#999999]">Today's Earnings</p>
              <p className="mt-1 font-mono text-3xl font-semibold tabular-nums text-neutral-950 dark:text-white">
                {formatINR(todayEarnings)}
              </p>
            </div>

            <p className="mt-3 text-xs text-neutral-500 dark:text-[#666666]">
              Each unique income entry awards 500 XP regardless of amount.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-neutral-200 pt-4 dark:border-[#242424]">
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">Lifetime</p>
              <p className="mt-1 truncate font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                {formatINR(stats.totalLifetimeEarnings)}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">Entries</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                {stats.totalEarningEntries}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">Income XP</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-neutral-950 dark:text-white">
                {formatNumber(stats.totalMoneyXp)}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Personal Best Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-neutral-900 dark:text-white" strokeWidth={1.75} />
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Personal Best
            </h3>
          </div>
          <span className="font-mono text-xs text-neutral-500 dark:text-[#666666]">
            {stats.totalSuccessfulDays} successful {stats.totalSuccessfulDays === 1 ? 'day' : 'days'}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-4">
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Highest Daily XP</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {formatNumber(stats.personalBestXp)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Date Achieved</p>
            <p className="mt-1 font-mono text-base font-medium text-neutral-950 dark:text-white sm:text-lg">
              {stats.personalBestDate ? formatShortDate(stats.personalBestDate) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Most Tasks in a Day</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.highestCompletedTasksInDay}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Current Streak</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.currentStreak}d
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
