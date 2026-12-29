import React, { useMemo, useState } from 'react';
import { ChevronRight, Trophy, ArrowUpRight } from 'lucide-react';
import { DailyRecord, DailyStatus, Earning, Task, UserStats } from '../db/types';
import {
  addDays,
  formatDisplayDate,
  formatINR,
  formatNumber,
  formatShortDate,
} from '../lib/dates';
import { ModalSheet } from './ModalSheet';

interface RecordsScreenProps {
  todayStr: string;
  records: DailyRecord[];
  tasks: Task[];
  earnings: Earning[];
  stats: UserStats;
  onInspectTasksForDate: (date: string) => void;
}

function getStatusLabel(status: DailyStatus): string {
  switch (status) {
    case 'completed':
      return 'Completed';
    case 'incomplete':
      return 'Incomplete';
    case 'in_progress':
      return 'In progress';
    default:
      return 'No tasks';
  }
}

export const RecordsScreen: React.FC<RecordsScreenProps> = ({
  todayStr,
  records,
  tasks,
  earnings,
  stats,
  onInspectTasksForDate,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'incomplete'>('all');
  const [selectedRecord, setSelectedRecord] = useState<DailyRecord | null>(null);

  const recordMap = useMemo(() => {
    const map = new Map<string, DailyRecord>();
    for (const r of records) map.set(r.date, r);
    return map;
  }, [records]);

  // Last 14 days bar chart data
  const chartDays = useMemo(() => {
    const days: { date: string; label: string; finalXp: number; completed: boolean }[] = [];
    for (let i = -13; i <= 0; i++) {
      const d = addDays(todayStr, i);
      const rec = recordMap.get(d);
      days.push({
        date: d,
        label: d.slice(8),
        finalXp: rec?.finalDailyXp ?? 0,
        completed: rec?.status === 'completed',
      });
    }
    return days;
  }, [todayStr, recordMap]);

  const maxChartXp = useMemo(
    () => Math.max(100, ...chartDays.map((d) => d.finalXp)),
    [chartDays]
  );

  const sortedHistory = useMemo(() => {
    const filtered = records.filter((r) => {
      if (statusFilter === 'completed') return r.status === 'completed';
      if (statusFilter === 'incomplete') return r.status === 'incomplete';
      return r.totalTasks > 0 || r.moneyEarned > 0 || r.moneyXp > 0 || r.date === todayStr;
    });
    return filtered.sort((a, b) => b.date.localeCompare(a.date));
  }, [records, statusFilter, todayStr]);

  const selectedDayTasks = useMemo(
    () => (selectedRecord ? tasks.filter((t) => t.date === selectedRecord.date) : []),
    [selectedRecord, tasks]
  );

  const selectedDayEarnings = useMemo(
    () => (selectedRecord ? earnings.filter((e) => e.date === selectedRecord.date) : []),
    [selectedRecord, earnings]
  );

  return (
    <div className="space-y-6 animate-fade-slide">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-2xl">
          Records
        </h1>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-[#999999]">
          Daily history, streaks, and personal best performance.
        </p>
      </div>

      {/* Personal Best Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-neutral-900 dark:text-white" strokeWidth={1.75} />
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Personal Best
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-4">
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Highest XP Day</p>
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
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Tasks Completed</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.personalBestCompletedTasks}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Money XP Earned</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {formatNumber(stats.personalBestMoneyXp)}
            </p>
          </div>
        </div>
      </section>

      {/* Streak Summary */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Current Streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
            {stats.currentStreak}d
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Longest Streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
            {stats.longestStreak}d
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Successful Days</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
            {stats.totalSuccessfulDays}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#303030] dark:bg-[#141414]">
          <p className="text-xs text-neutral-500 dark:text-[#666666]">Incomplete Days</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
            {stats.totalIncompleteDays}
          </p>
        </div>
      </section>

      {/* Lightweight 14-day Awarded XP SVG Chart */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-[#303030] dark:bg-[#141414]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            14-Day Final XP
          </h2>
          <span className="font-mono text-xs tabular-nums text-neutral-500 dark:text-[#666666]">
            Peak {formatNumber(Math.max(0, ...chartDays.map((d) => d.finalXp)))} XP
          </span>
        </div>

        <div className="flex h-36 items-end gap-1.5 sm:gap-2">
          {chartDays.map((day) => {
            const heightPct = day.finalXp > 0 ? Math.max(8, (day.finalXp / maxChartXp) * 100) : 3;
            const rec = recordMap.get(day.date);
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => {
                  if (rec) setSelectedRecord(rec);
                }}
                title={`${formatShortDate(day.date)}: ${day.finalXp} XP`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-2 focus-visible:outline-none"
              >
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-sm transition-all duration-200 ${
                      day.finalXp > 0
                        ? 'bg-neutral-950 group-hover:opacity-80 dark:bg-white'
                        : 'bg-neutral-200 dark:bg-[#242424]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] tabular-nums text-neutral-500 dark:text-[#666666]">
                  {day.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter */}
      <div className="flex items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-[#242424] dark:bg-[#141414] sm:w-fit">
        {([
          { id: 'all', label: 'All Days' },
          { id: 'completed', label: 'Completed' },
          { id: 'incomplete', label: 'Incomplete' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`h-9 flex-1 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-colors sm:flex-initial ${
              statusFilter === tab.id
                ? 'bg-white text-neutral-950 shadow-sm dark:bg-[#1C1C1C] dark:text-white'
                : 'text-neutral-600 hover:text-neutral-950 dark:text-[#999999] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Chronological History */}
      <section className="rounded-2xl border border-neutral-200 bg-white dark:border-[#303030] dark:bg-[#141414]">
        <div className="border-b border-neutral-200 px-5 py-4 dark:border-[#242424]">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Daily Performance Log
          </h2>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-neutral-950 dark:text-white">
              No matching daily records
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-[#666666]">
              Complete tasks or record earnings to build your performance archive.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200 dark:divide-[#242424]">
            {sortedHistory.map((rec) => (
              <li key={rec.date}>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(rec)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#181818]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span className="text-sm font-semibold text-neutral-950 dark:text-white">
                        {formatDisplayDate(rec.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                      </span>
                      <span className="text-xs text-neutral-500 dark:text-[#999999]">
                        {getStatusLabel(rec.status)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-neutral-500 dark:text-[#666666]">
                      <span>
                        {rec.completedTasks}/{rec.totalTasks} tasks ({rec.completionPercentage.toFixed(0)}%)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatINR(rec.moneyEarned)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold tabular-nums text-neutral-950 dark:text-white">
                        {formatNumber(rec.finalDailyXp)} XP
                      </p>
                      {rec.status !== 'completed' && rec.provisionalTaskXp > 0 && (
                        <p className="font-mono text-[10px] tabular-nums text-neutral-500 dark:text-[#666666]">
                          {rec.provisionalTaskXp} prov.
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 dark:text-[#666666]" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Individual Date Inspector Modal */}
      <ModalSheet
        open={!!selectedRecord}
        onClose={() => setSelectedRecord(null)}
        title={selectedRecord ? formatDisplayDate(selectedRecord.date) : ''}
        subtitle={selectedRecord ? `Status: ${getStatusLabel(selectedRecord.status)}` : ''}
      >
        {selectedRecord && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-neutral-200 pb-5 font-mono text-xs tabular-nums dark:border-[#242424]">
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Total Tasks</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {selectedRecord.totalTasks}
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Completed / Incomplete</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {selectedRecord.completedTasks} / {selectedRecord.incompleteTasks}
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Completion Rate</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {selectedRecord.completionPercentage.toFixed(2).replace(/\.00$/, '')}%
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Provisional Task XP</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {selectedRecord.provisionalTaskXp} XP
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Awarded Task XP</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {selectedRecord.awardedTaskXp} XP
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Completion Bonus</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  +{selectedRecord.completionBonus} XP
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Money Earned</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {formatINR(selectedRecord.moneyEarned)}
                </p>
              </div>
              <div>
                <p className="text-neutral-500 dark:text-[#666666]">Money XP</p>
                <p className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white">
                  {formatNumber(selectedRecord.moneyXp)} XP
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500 dark:text-[#999999]">
                Final Daily XP
              </span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
                {formatNumber(selectedRecord.finalDailyXp)} XP
              </span>
            </div>

            {selectedDayTasks.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold text-neutral-700 dark:text-[#CCCCCC]">
                  Tasks ({selectedDayTasks.length})
                </h3>
                <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-[#999999]">
                  {selectedDayTasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2">
                      <span className={t.completed ? 'line-through opacity-70 truncate' : 'truncate text-neutral-950 dark:text-white'}>
                        {t.title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px]">
                        {t.completed ? 'Done' : 'Pending'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {selectedDayEarnings.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold text-neutral-700 dark:text-[#CCCCCC]">
                  Earnings ({selectedDayEarnings.length})
                </h3>
                <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-[#999999]">
                  {selectedDayEarnings.map((e) => (
                    <li key={e.id ?? e.transactionId} className="flex items-center justify-between gap-2">
                      <span className="truncate">{e.source}</span>
                      <span className="shrink-0 font-mono text-[11px] font-medium text-neutral-950 dark:text-white">
                        {formatINR(e.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const target = selectedRecord.date;
                setSelectedRecord(null);
                onInspectTasksForDate(target);
              }}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-300 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-100 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
            >
              Open Date in Tasks
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </ModalSheet>
    </div>
  );
};
