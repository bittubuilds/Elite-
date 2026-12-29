import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, Calendar } from 'lucide-react';
import { DailyRecord, DAILY_COMPLETION_BONUS, Task, TASK_XP_VALUE } from '../db/types';
import {
  addDays,
  formatDisplayDate,
  formatTime,
  formatWeekdayDate,
} from '../lib/dates';

interface TasksScreenProps {
  todayStr: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  tasks: Task[];
  dailyRecord: DailyRecord | undefined;
  onOpenAddTask: (date: string) => void;
  onEditTask: (task: Task) => void;
  onToggleTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onDeleteAllForDate: (date: string) => void;
}

type TaskFilter = 'all' | 'pending' | 'completed';

export const TasksScreen: React.FC<TasksScreenProps> = ({
  todayStr,
  selectedDate,
  onSelectDate,
  tasks,
  dailyRecord,
  onOpenAddTask,
  onEditTask,
  onToggleTask,
  onDeleteTask,
  onDeleteAllForDate,
}) => {
  const [filter, setFilter] = useState<TaskFilter>('all');

  const dateStrip = useMemo(() => {
    const days: string[] = [];
    for (let i = -6; i <= 0; i++) {
      days.push(addDays(todayStr, i));
    }
    if (!days.includes(selectedDate)) {
      days.push(selectedDate);
      days.sort();
    }
    return days;
  }, [todayStr, selectedDate]);

  const filteredTasks = useMemo(() => {
    const sorted = [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return a.createdAt - b.createdAt;
    });
    if (filter === 'pending') return sorted.filter((t) => !t.completed);
    if (filter === 'completed') return sorted.filter((t) => t.completed);
    return sorted;
  }, [tasks, filter]);

  const totalTasks = tasks.length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const pendingCount = totalTasks - completedCount;
  const pct = totalTasks === 0 ? 0 : (completedCount / totalTasks) * 100;
  const isComplete = dailyRecord?.status === 'completed';
  const isPastIncomplete = dailyRecord?.status === 'incomplete';
  const isToday = selectedDate === todayStr;

  return (
    <div className="space-y-6 animate-fade-slide">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-2xl">
            Tasks
          </h1>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-[#999999]">
            {isToday ? 'Today · ' : 'History · '}
            {formatDisplayDate(selectedDate)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="relative flex h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-mono text-neutral-900 dark:border-[#303030] dark:bg-[#141414] dark:text-white">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-[#999999]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              aria-label="Select date"
              className="bg-transparent text-xs focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => onOpenAddTask(selectedDate)}
            className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* Horizontal date scroller */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {dateStrip.map((d) => {
          const { weekday, day } = formatWeekdayDate(d);
          const active = d === selectedDate;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDate(d)}
              className={`flex min-h-[56px] min-w-[48px] shrink-0 flex-col items-center justify-center rounded-xl border px-2 text-xs transition-colors ${
                active
                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-[#080808]'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 dark:border-[#303030] dark:bg-[#141414] dark:text-[#999999] dark:hover:border-[#555555]'
              }`}
            >
              <span className="text-[10px] font-medium opacity-75">{weekday}</span>
              <span className="mt-0.5 font-mono text-sm font-semibold tabular-nums">{day}</span>
            </button>
          );
        })}
      </div>

      {/* Daily Progress Summary */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-[#303030] dark:bg-[#141414]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {completedCount} / {totalTasks}
            </span>
            <span className="text-xs text-neutral-500 dark:text-[#999999]">
              tasks completed
            </span>
          </div>
          <span className="font-mono text-sm font-medium tabular-nums text-neutral-950 dark:text-white">
            {pct.toFixed(pct % 1 === 0 ? 0 : 2)}%
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-[#1C1C1C]">
          <div
            className="h-full rounded-full bg-neutral-950 transition-all duration-300 ease-out dark:bg-white"
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-[#999999]">
          <span className="font-mono tabular-nums">
            {isComplete
              ? `Awarded: ${dailyRecord?.awardedTaskXp ?? 0} XP + ${DAILY_COMPLETION_BONUS} XP bonus`
              : isPastIncomplete
              ? `Incomplete day · ${completedCount * TASK_XP_VALUE} provisional XP (0 awarded)`
              : `Provisional: ${completedCount * TASK_XP_VALUE} XP · Finish all for +${DAILY_COMPLETION_BONUS} XP bonus`}
          </span>
          <span>
            {isComplete
              ? 'Day finalized'
              : isPastIncomplete
              ? 'Archived incomplete'
              : `${pendingCount} pending`}
          </span>
        </div>
      </section>

      {/* Segmented Filter Tabs + Delete All */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-[#242424] dark:bg-[#141414] sm:w-fit">
          {([
            { id: 'all', label: `All (${totalTasks})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'completed', label: `Completed (${completedCount})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 flex-1 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-colors sm:flex-initial ${
                filter === tab.id
                  ? 'bg-white text-neutral-950 shadow-sm dark:bg-[#1C1C1C] dark:text-white'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-[#999999] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {totalTasks > 0 && (
          <button
            type="button"
            onClick={() => onDeleteAllForDate(selectedDate)}
            className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-neutral-300 px-3.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-[#303030] dark:text-[#CCCCCC] dark:hover:border-white dark:hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete All Tasks
          </button>
        )}
      </div>

      {/* Checklist */}
      <section className="rounded-2xl border border-neutral-200 bg-white dark:border-[#303030] dark:bg-[#141414]">
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-neutral-950 dark:text-white">
              {totalTasks === 0
                ? 'No tasks scheduled for this date'
                : filter === 'pending'
                ? 'No pending tasks remaining'
                : 'No completed tasks yet'}
            </p>
            <p className="mt-1 text-xs text-neutral-500 dark:text-[#666666]">
              {totalTasks === 0
                ? 'Add tasks worth 10 XP each. Complete all of them to unlock the +15 XP daily bonus.'
                : 'Switch filter tabs or add another task.'}
            </p>
            {totalTasks === 0 && (
              <button
                type="button"
                onClick={() => onOpenAddTask(selectedDate)}
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white transition-all hover:bg-neutral-800 dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
              >
                <Plus className="h-4 w-4" />
                Add First Task
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-neutral-200 dark:divide-[#242424]">
            {filteredTasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-col gap-1 px-3 py-2 transition-colors hover:bg-neutral-50 dark:hover:bg-[#181818] sm:flex-row sm:items-start sm:gap-2 sm:px-4"
              >
                <div className="flex flex-1 items-start gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task)}
                    aria-label={task.completed ? `Mark "${task.title}" pending` : `Mark "${task.title}" completed`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 dark:focus-visible:ring-white"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                        task.completed
                          ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-[#080808]'
                          : 'border-neutral-400 bg-transparent dark:border-[#555555]'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" strokeWidth={2.75} />}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleTask(task)}
                    className="min-w-0 flex-1 py-2.5 text-left"
                  >
                    <p
                      className={`text-sm font-medium leading-snug break-words ${
                        task.completed
                          ? 'text-neutral-400 line-through dark:text-[#666666]'
                          : 'text-neutral-950 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p
                        className={`mt-1 text-xs leading-relaxed break-words ${
                          task.completed
                            ? 'text-neutral-400 dark:text-[#555555]'
                            : 'text-neutral-600 dark:text-[#999999]'
                        }`}
                      >
                        {task.description}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-neutral-500 dark:text-[#666666]">
                      <span>+{task.xpValue} XP</span>
                      <span aria-hidden="true">·</span>
                      <span>Added {formatTime(task.createdAt)}</span>
                      {task.completed && task.completedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Done {formatTime(task.completedAt)}</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2 pb-1.5 pl-13 sm:self-center sm:pb-0 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    aria-label={`Edit "${task.title}"`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition-colors hover:border-neutral-400 hover:text-neutral-950 dark:border-[#2A2A2A] dark:text-[#999999] dark:hover:border-[#555555] dark:hover:text-white"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    aria-label={`Delete "${task.title}"`}
                    className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-neutral-300 px-3 text-xs font-medium text-neutral-800 transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white dark:border-[#3A3A3A] dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-[#080808]"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Delete</span>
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
