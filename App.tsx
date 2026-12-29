import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  CheckSquare,
  IndianRupee,
  LayoutDashboard,
  Plus,
  User,
  WifiOff,
} from 'lucide-react';
import {
  addEarning,
  addTask,
  createDefaultSettings,
  createDefaultStats,
  db,
  deleteEarning,
  deleteTask,
  deleteTasksForDate,
  initializeDatabase,
  MutationResult,
  reconcileDateRollover,
  resetAllData,
  toggleTaskCompletion,
  updateEarning,
  updateSettings,
  updateTask,
} from './db/database';
import { AppSettings, AppTab, Earning, RankConfig, Task } from './db/types';
import { getLocalDateString } from './lib/dates';
import { sendLocalNotification } from './lib/notifications';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { DashboardScreen } from './components/DashboardScreen';
import { TasksScreen } from './components/TasksScreen';
import { EarningsScreen } from './components/EarningsScreen';
import { RecordsScreen } from './components/RecordsScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { TaskFormModal } from './components/TaskFormModal';
import { EarningFormModal } from './components/EarningFormModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { RankUpModal } from './components/RankUpModal';
import { ToastContainer, ToastMessage } from './components/Toast';
import { PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.FC<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'earnings', label: 'Earnings', icon: IndianRupee },
  { id: 'records', label: 'Records', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  const isOnline = useOnlineStatus();

  const [dbReady, setDbReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [todayStr, setTodayStr] = useState(() => getLocalDateString());
  const [selectedTaskDate, setSelectedTaskDate] = useState(() => getLocalDateString());

  // Modals & sheets
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalDate, setTaskModalDate] = useState(() => getLocalDateString());
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [earningModalOpen, setEarningModalOpen] = useState(false);
  const [editingEarning, setEditingEarning] = useState<Earning | null>(null);

  // Confirmations for critical edge cases
  const [reopenAddDate, setReopenAddDate] = useState<string | null>(null);
  const [reopenToggleTask, setReopenToggleTask] = useState<Task | null>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Task | null>(null);
  const [pendingDeleteAllDate, setPendingDeleteAllDate] = useState<string | null>(null);
  const [pendingDeleteEarning, setPendingDeleteEarning] = useState<Earning | null>(null);

  // Rank-up overlay
  const [rankUpBanner, setRankUpBanner] = useState<RankConfig | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(0);

  const notify = useCallback(
    (text: string, tone: 'default' | 'error' | 'success' = 'default') => {
      const id = ++toastIdRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  // Initialize IndexedDB & reconcile rollover
  useEffect(() => {
    let active = true;
    initializeDatabase()
      .then(() => {
        if (active) setDbReady(true);
      })
      .catch((err) => {
        if (active) {
          setInitError(
            err instanceof Error
              ? err.message
              : 'Could not open local storage database (IndexedDB).'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Reconcile local date changes (next morning or device clock change)
  useEffect(() => {
    const checkDate = () => {
      const current = getLocalDateString();
      if (current !== todayStr) {
        setTodayStr(current);
        setSelectedTaskDate((prev) => (prev === todayStr ? current : prev));
        reconcileDateRollover().catch(() => undefined);
      }
    };

    const interval = window.setInterval(checkDate, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDate();
        reconcileDateRollover().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [todayStr]);

  // Live reactive IndexedDB queries
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []) ?? [];
  const dailyRecords = useLiveQuery(() => db.dailyRecords.toArray(), [], []) ?? [];
  const earnings = useLiveQuery(() => db.earnings.toArray(), [], []) ?? [];
  const statsRow = useLiveQuery(() => db.userStats.get('primary'), [], undefined);
  const settingsRow = useLiveQuery(() => db.settings.get('primary'), [], undefined);
  const achievements = useLiveQuery(() => db.achievements.toArray(), [], []) ?? [];

  const stats = useMemo(() => statsRow ?? createDefaultStats(), [statsRow]);
  const settings = useMemo(() => settingsRow ?? createDefaultSettings(), [settingsRow]);

  const todayRecord = useMemo(
    () => dailyRecords.find((r) => r.date === todayStr),
    [dailyRecords, todayStr]
  );

  const selectedDateRecord = useMemo(
    () => dailyRecords.find((r) => r.date === selectedTaskDate),
    [dailyRecords, selectedTaskDate]
  );

  const selectedDateTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedTaskDate),
    [tasks, selectedTaskDate]
  );

  // Sync theme class + theme-color meta tag
  useEffect(() => {
    const isDark = settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#080808' : '#F7F7F7');
    }
  }, [settings.theme]);

  // Optional daily incomplete progress reminder
  useEffect(() => {
    if (!dbReady || !settings.notificationsEnabled || !settings.dailyReminderEnabled) return;

    const checkReminder = () => {
      const nowDate = getLocalDateString();
      if (settings.lastReminderDate === nowDate) return;
      const pendingToday = tasks.filter((t) => t.date === nowDate && !t.completed).length;
      if (pendingToday === 0) return;

      const [hh, mm] = settings.reminderTime.split(':').map(Number);
      const now = new Date();
      if (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)) {
        const sent = sendLocalNotification(
          'ELITE TRACKER — Daily Progress',
          `${pendingToday} ${pendingToday === 1 ? 'task remains' : 'tasks remain'} today to unlock your daily XP bonus.`,
          `elite-reminder-${nowDate}`
        );
        if (sent) {
          updateSettings({ lastReminderDate: nowDate }).catch(() => undefined);
        }
      }
    };

    checkReminder();
    const id = window.setInterval(checkReminder, 60000);
    return () => window.clearInterval(id);
  }, [
    dbReady,
    settings.notificationsEnabled,
    settings.dailyReminderEnabled,
    settings.reminderTime,
    settings.lastReminderDate,
    tasks,
  ]);

  const handleMutationFeedback = useCallback(
    (result: MutationResult, defaultMsg?: string) => {
      if (result.dayCompleted && result.awardedTodayXp !== undefined) {
        notify(`Day complete! +${result.awardedTodayXp} XP awarded.`, 'success');
        if (settings.notificationsEnabled) {
          sendLocalNotification(
            'Daily Mission Complete',
            `All tasks finished. +${result.awardedTodayXp} XP added to your lifetime rank.`,
            `elite-day-complete-${getLocalDateString()}`
          );
        }
      } else if (defaultMsg) {
        notify(defaultMsg, 'success');
      }

      if (result.rankedUp && result.newRank) {
        setRankUpBanner(result.newRank);
        if (settings.notificationsEnabled) {
          sendLocalNotification(
            `Rank Unlocked: ${result.newRank.name}`,
            `Level ${String(result.newRank.level).padStart(2, '0')} achieved.`,
            `elite-rank-${result.newRank.level}`
          );
        }
      }
    },
    [notify, settings.notificationsEnabled]
  );

  // Add Task trigger with finalized-day reopen confirmation
  const requestOpenAddTask = (date: string) => {
    const rec = dailyRecords.find((r) => r.date === date);
    if (rec?.status === 'completed') {
      setReopenAddDate(date);
      return;
    }
    setEditingTask(null);
    setTaskModalDate(date);
    setTaskModalOpen(true);
  };

  const handleConfirmReopenForAdd = () => {
    if (!reopenAddDate) return;
    const date = reopenAddDate;
    setReopenAddDate(null);
    setEditingTask(null);
    setTaskModalDate(date);
    setTaskModalOpen(true);
  };

  const handleSubmitTask = async (data: { title: string; description?: string }) => {
    if (editingTask?.id) {
      await updateTask(editingTask.id, data);
      notify('Task updated.', 'success');
    } else {
      const result = await addTask({
        title: data.title,
        description: data.description,
        date: taskModalDate,
      });
      handleMutationFeedback(result, 'Task added.');
    }
  };

  const handleRequestToggleTask = async (task: Task) => {
    if (!task.id) return;
    const rec = dailyRecords.find((r) => r.date === task.date);
    // If unchecking a task on an already finalized (100%) day, confirm reopening
    if (task.completed && rec?.status === 'completed') {
      setReopenToggleTask(task);
      return;
    }
    const result = await toggleTaskCompletion(task.id);
    handleMutationFeedback(
      result,
      !task.completed ? 'Task completed (+10 provisional XP).' : 'Task marked pending.'
    );
  };

  const handleConfirmReopenToggle = async () => {
    if (!reopenToggleTask?.id) return;
    const target = reopenToggleTask;
    setReopenToggleTask(null);
    const result = await toggleTaskCompletion(target.id!);
    handleMutationFeedback(result, 'Day reopened. Task XP moved back to provisional.');
  };

  const handleConfirmDeleteTask = async () => {
    if (!pendingDeleteTask?.id) return;
    const id = pendingDeleteTask.id;
    setPendingDeleteTask(null);
    const result = await deleteTask(id);
    handleMutationFeedback(result, 'Task deleted.');
  };

  const handleConfirmDeleteAllForDate = async () => {
    if (!pendingDeleteAllDate) return;
    const target = pendingDeleteAllDate;
    setPendingDeleteAllDate(null);
    const removed = await deleteTasksForDate(target);
    notify(removed === 1 ? '1 task deleted.' : `${removed} tasks deleted.`, 'default');
  };

  const handleSubmitEarning = async (data: {
    amount: number;
    source: string;
    date: string;
    description?: string;
  }) => {
    if (editingEarning?.id) {
      await updateEarning(editingEarning.id, data);
      notify('Earning updated. Awarded XP unchanged.', 'success');
    } else {
      const result = await addEarning(data);
      handleMutationFeedback(result, 'Earning recorded (+500 XP).');
    }
  };

  const handleConfirmDeleteEarning = async () => {
    if (!pendingDeleteEarning?.id) return;
    const id = pendingDeleteEarning.id;
    setPendingDeleteEarning(null);
    await deleteEarning(id);
    notify('Entry removed. Already-awarded XP preserved.');
  };

  const handleUpdateSettings = async (partial: Partial<Omit<AppSettings, 'id'>>) => {
    await updateSettings(partial);
  };

  if (initError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#080808] p-6 text-white">
        <div className="max-w-sm rounded-2xl border border-[#303030] bg-[#141414] p-6 text-center">
          <h1 className="text-lg font-semibold">Storage Unavailable</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#999999]">{initError}</p>
        </div>
      </div>
    );
  }

  if (!dbReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#080808] text-white">
        <p className="text-xl font-bold tracking-[0.25em]">ELITE</p>
        <p className="mt-2 font-mono text-xs text-[#666666]">Loading local vault...</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F7F7F7] text-neutral-950 transition-colors duration-200 dark:bg-[#080808] dark:text-white">
      {/* Top Bar — 3-zone contract on desktop, compact 48px bar on mobile */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-[#F7F7F7]/90 backdrop-blur-md dark:border-[#1E1E1E] dark:bg-[#080808]/90 pt-safe">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="shrink-0 whitespace-nowrap text-base font-bold tracking-[0.2em] text-neutral-950 dark:text-white md:text-lg"
          >
            ELITE
          </button>

          {/* Zone 2: Desktop single-line navigation */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-medium transition-colors ${
                    active
                      ? 'border-neutral-950 text-neutral-950 dark:border-white dark:text-white'
                      : 'border-transparent text-neutral-500 hover:text-neutral-950 dark:text-[#999999] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (desktop) or compact controls (mobile) */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden md:block">
              <button
                type="button"
                onClick={() => requestOpenAddTask(todayStr)}
                className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-neutral-950 px-4 text-xs font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            </div>
            <div className="flex items-center gap-2 md:hidden">
              <PWAInstallButton variant="compact" />
              <span className="font-mono text-[11px] font-medium text-neutral-500 dark:text-[#999999]">
                {stats.currentRank}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                aria-label="Open profile"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300 text-neutral-900 dark:border-[#303030] dark:text-white"
              >
                <User className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:px-6 md:pb-14 md:pt-8">
        {!isOnline && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs text-neutral-700 dark:border-[#303030] dark:bg-[#141414] dark:text-[#CCCCCC]">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>Offline mode active. Changes are saved locally and persist automatically.</span>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardScreen
            todayStr={todayStr}
            stats={stats}
            todayRecord={todayRecord}
            rankThresholds={settings.rankThresholds}
            onNavigate={setActiveTab}
            onAddTask={() => requestOpenAddTask(todayStr)}
            onRecordEarning={() => {
              setEditingEarning(null);
              setEarningModalOpen(true);
            }}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksScreen
            todayStr={todayStr}
            selectedDate={selectedTaskDate}
            onSelectDate={setSelectedTaskDate}
            tasks={selectedDateTasks}
            dailyRecord={selectedDateRecord}
            onOpenAddTask={requestOpenAddTask}
            onEditTask={(task) => {
              setEditingTask(task);
              setTaskModalDate(task.date);
              setTaskModalOpen(true);
            }}
            onToggleTask={handleRequestToggleTask}
            onDeleteTask={setPendingDeleteTask}
            onDeleteAllForDate={setPendingDeleteAllDate}
          />
        )}

        {activeTab === 'earnings' && (
          <EarningsScreen
            todayStr={todayStr}
            earnings={earnings}
            stats={stats}
            onAddEarning={() => {
              setEditingEarning(null);
              setEarningModalOpen(true);
            }}
            onEditEarning={(earning) => {
              setEditingEarning(earning);
              setEarningModalOpen(true);
            }}
            onDeleteEarning={setPendingDeleteEarning}
          />
        )}

        {activeTab === 'records' && (
          <RecordsScreen
            todayStr={todayStr}
            records={dailyRecords}
            tasks={tasks}
            earnings={earnings}
            stats={stats}
            onInspectTasksForDate={(date) => {
              setSelectedTaskDate(date);
              setActiveTab('tasks');
            }}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileScreen
            stats={stats}
            settings={settings}
            achievements={achievements}
            onUpdateSettings={handleUpdateSettings}
            onResetAllData={resetAllData}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (56px compact thumb zone) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200 bg-[#F7F7F7]/95 backdrop-blur-md dark:border-[#1E1E1E] dark:bg-[#080808]/95 pb-safe md:hidden"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex h-full flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-400 dark:text-[#666666]'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.25 : 1.75} />
                <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Confirmation Dialogs */}
      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSubmitTask}
        onDelete={setPendingDeleteTask}
        editingTask={editingTask}
        targetDate={taskModalDate}
      />

      <EarningFormModal
        open={earningModalOpen}
        onClose={() => {
          setEarningModalOpen(false);
          setEditingEarning(null);
        }}
        onSubmit={handleSubmitEarning}
        editingEarning={editingEarning}
      />

      <ConfirmDialog
        open={!!reopenAddDate}
        onClose={() => setReopenAddDate(null)}
        onConfirm={handleConfirmReopenForAdd}
        title="Reopen Finalized Day?"
        confirmLabel="Reopen & Add Task"
        message="This day is already finalized at 100%. Adding a new task will reopen the day and move its awarded task XP and +15 XP bonus back to provisional until all tasks are completed again. No duplicate XP will be awarded."
      />

      <ConfirmDialog
        open={!!reopenToggleTask}
        onClose={() => setReopenToggleTask(null)}
        onConfirm={handleConfirmReopenToggle}
        title="Reopen Finalized Day?"
        confirmLabel="Reopen Day"
        message="Marking this task pending will reopen the finalized day and recalculate its task reward. Awarded task XP and the +15 XP bonus will be held as provisional until all tasks are complete again."
      />

      <ConfirmDialog
        open={!!pendingDeleteTask}
        onClose={() => setPendingDeleteTask(null)}
        onConfirm={handleConfirmDeleteTask}
        title="Delete Task"
        confirmLabel="Delete Task"
        destructive
        message={
          pendingDeleteTask
            ? `Delete "${pendingDeleteTask.title}"? Daily progress and task XP will be recalculated automatically.`
            : ''
        }
      />

      <ConfirmDialog
        open={!!pendingDeleteAllDate}
        onClose={() => setPendingDeleteAllDate(null)}
        onConfirm={handleConfirmDeleteAllForDate}
        title="Delete All Tasks?"
        confirmLabel="Delete All"
        destructive
        message="This will permanently remove all tasks scheduled for this date and recalculate daily progress and task XP."
      />

      <ConfirmDialog
        open={!!pendingDeleteEarning}
        onClose={() => setPendingDeleteEarning(null)}
        onConfirm={handleConfirmDeleteEarning}
        title="Delete Earning Entry"
        confirmLabel="Delete Entry"
        destructive
        message={
          pendingDeleteEarning
            ? `Remove this ${pendingDeleteEarning.source} entry from your financial history? Its already-awarded 500 XP remains preserved in your XP ledger.`
            : ''
        }
      />

      <RankUpModal
        rank={rankUpBanner}
        lifetimeXp={stats.lifetimeXp}
        onClose={() => setRankUpBanner(null)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
