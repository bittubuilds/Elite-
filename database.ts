import Dexie, { Table } from 'dexie';
import {
  Achievement,
  AppSettings,
  DAILY_COMPLETION_BONUS,
  DailyRecord,
  DailyStatus,
  Earning,
  EARNING_XP_VALUE,
  RankConfig,
  Task,
  TASK_XP_VALUE,
  UserStats,
} from './types';
import { addDays, getLocalDateString } from '../lib/dates';
import { DEFAULT_RANKS, getRankProgress, normalizeRanks } from '../lib/ranks';

export class EliteTrackerDB extends Dexie {
  tasks!: Table<Task, number>;
  dailyRecords!: Table<DailyRecord, string>;
  earnings!: Table<Earning, number>;
  userStats!: Table<UserStats, string>;
  achievements!: Table<Achievement, number>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('EliteTrackerDB');
    this.version(1).stores({
      tasks: '++id, date, completed, createdAt, completedAt',
      dailyRecords: '&date, status, finalDailyXp, finalized',
      earnings: '++id, &transactionId, date, createdAt, xpAwarded',
      userStats: '&id',
      achievements: '++id, &code, unlockedAt',
      settings: '&id',
    });
  }
}

export const db = new EliteTrackerDB();

export interface MutationResult {
  rankedUp: boolean;
  newRank?: RankConfig;
  dayCompleted?: boolean;
  awardedTodayXp?: number;
}

export function createDefaultStats(): UserStats {
  return {
    id: 'primary',
    lifetimeXp: 0,
    totalTaskXp: 0,
    totalBonusXp: 0,
    totalMoneyXp: 0,
    totalLifetimeEarnings: 0,
    totalEarningEntries: 0,
    totalTasksCompleted: 0,
    totalSuccessfulDays: 0,
    totalIncompleteDays: 0,
    currentStreak: 0,
    longestStreak: 0,
    currentLevel: 1,
    currentRank: DEFAULT_RANKS[0].name,
    personalBestXp: 0,
    personalBestDate: null,
    personalBestCompletedTasks: 0,
    personalBestMoneyXp: 0,
    highestCompletedTasksInDay: 0,
    highestCompletedTasksDate: null,
    updatedAt: Date.now(),
  };
}

export function createDefaultSettings(): AppSettings {
  return {
    id: 'primary',
    theme: 'dark',
    displayName: 'Operator',
    dailyResetHour: 0,
    notificationsEnabled: false,
    dailyReminderEnabled: false,
    reminderTime: '20:00',
    rankThresholds: DEFAULT_RANKS,
    lastActiveDate: getLocalDateString(),
    lastReminderDate: null,
  };
}

function generateTransactionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `TX-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  }
  return `TX-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/**
 * Recomputes a single day's DailyRecord from current tasks & earnings,
 * preserving immutable moneyXp already awarded on that date.
 */
async function recomputeDailyRecordInTx(
  date: string,
  todayStr: string,
  moneyXpDelta = 0
): Promise<DailyRecord> {
  const existing = await db.dailyRecords.get(date);
  const dayTasks = await db.tasks.where('date').equals(date).toArray();
  const dayEarnings = await db.earnings.where('date').equals(date).toArray();

  const totalTasks = dayTasks.length;
  const completedTasks = dayTasks.filter((t) => t.completed).length;
  const incompleteTasks = totalTasks - completedTasks;
  const completionPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 10000) / 100;

  const provisionalTaskXp = completedTasks * TASK_XP_VALUE;
  const isFullComplete = totalTasks > 0 && completedTasks === totalTasks;

  const awardedTaskXp = isFullComplete ? provisionalTaskXp : 0;
  const completionBonus = isFullComplete ? DAILY_COMPLETION_BONUS : 0;

  const moneyEarned = dayEarnings.reduce((sum, e) => sum + e.amount, 0);
  const moneyXp = (existing?.moneyXp ?? 0) + moneyXpDelta;

  const finalDailyXp = awardedTaskXp + completionBonus + moneyXp;

  let status: DailyStatus = 'empty';
  if (totalTasks === 0) {
    status = 'empty';
  } else if (isFullComplete) {
    status = 'completed';
  } else if (date < todayStr) {
    status = 'incomplete';
  } else {
    status = 'in_progress';
  }

  const record: DailyRecord = {
    date,
    totalTasks,
    completedTasks,
    incompleteTasks,
    completionPercentage,
    provisionalTaskXp,
    awardedTaskXp,
    completionBonus,
    moneyEarned,
    moneyXp,
    finalDailyXp,
    status,
    finalized: isFullComplete,
    updatedAt: Date.now(),
  };

  await db.dailyRecords.put(record);
  return record;
}

/**
 * Recomputes userStats & rank achievements atomically from authoritative records.
 */
async function recomputeUserStatsInTx(
  todayStr: string
): Promise<{ stats: UserStats; rankedUp: boolean; newRank?: RankConfig }> {
  const prevStats = (await db.userStats.get('primary')) ?? createDefaultStats();
  const settings = (await db.settings.get('primary')) ?? createDefaultSettings();
  const ranks = normalizeRanks(settings.rankThresholds);

  const allRecords = await db.dailyRecords.toArray();
  const allEarnings = await db.earnings.toArray();
  const allTasks = await db.tasks.toArray();

  // Ensure every historical date before today with incomplete tasks is marked 'incomplete'
  for (const rec of allRecords) {
    if (rec.date < todayStr && rec.status === 'in_progress') {
      rec.status = rec.totalTasks > 0 && rec.completedTasks === rec.totalTasks ? 'completed' : 'incomplete';
      await db.dailyRecords.put(rec);
    }
  }

  const totalTaskXp = allRecords.reduce((sum, r) => sum + r.awardedTaskXp, 0);
  const totalBonusXp = allRecords.reduce((sum, r) => sum + r.completionBonus, 0);
  const totalMoneyXpFromRecords = allRecords.reduce((sum, r) => sum + r.moneyXp, 0);
  // Protect against any previously awarded moneyXp if records were ever absent
  const totalMoneyXp = Math.max(totalMoneyXpFromRecords, 0);

  const lifetimeXp = totalTaskXp + totalBonusXp + totalMoneyXp;

  const totalLifetimeEarnings = allEarnings.reduce((sum, e) => sum + e.amount, 0);
  const totalEarningEntries = allEarnings.length;
  const totalTasksCompleted = allTasks.filter((t) => t.completed).length;

  const totalSuccessfulDays = allRecords.filter((r) => r.status === 'completed').length;
  const totalIncompleteDays = allRecords.filter((r) => r.status === 'incomplete').length;

  // Compute Streaks using local calendar dates
  const completedDates = allRecords
    .filter((r) => r.status === 'completed')
    .map((r) => r.date)
    .sort();
  const completedSet = new Set(completedDates);

  // Longest streak
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDate: string | null = null;
  for (const d of completedDates) {
    if (prevDate && addDays(prevDate, 1) === d) {
      runningStreak += 1;
    } else {
      runningStreak = 1;
    }
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
    prevDate = d;
  }

  // Current streak (if today is completed, count from today; otherwise keep alive from yesterday)
  let currentStreak = 0;
  let cursor = completedSet.has(todayStr) ? todayStr : addDays(todayStr, -1);
  while (completedSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Personal Best (highest final daily XP)
  let bestRecord: DailyRecord | null = null;
  let highestTasksRecord: DailyRecord | null = null;
  for (const rec of allRecords) {
    if (rec.finalDailyXp > 0) {
      if (
        !bestRecord ||
        rec.finalDailyXp > bestRecord.finalDailyXp ||
        (rec.finalDailyXp === bestRecord.finalDailyXp && rec.date < bestRecord.date)
      ) {
        bestRecord = rec;
      }
    }
    if (rec.completedTasks > 0) {
      if (
        !highestTasksRecord ||
        rec.completedTasks > highestTasksRecord.completedTasks ||
        (rec.completedTasks === highestTasksRecord.completedTasks && rec.date < highestTasksRecord.date)
      ) {
        highestTasksRecord = rec;
      }
    }
  }

  const rankProgress = getRankProgress(lifetimeXp, ranks);
  const rankedUp = rankProgress.currentRank.level > prevStats.currentLevel;

  const stats: UserStats = {
    id: 'primary',
    lifetimeXp,
    totalTaskXp,
    totalBonusXp,
    totalMoneyXp,
    totalLifetimeEarnings,
    totalEarningEntries,
    totalTasksCompleted,
    totalSuccessfulDays,
    totalIncompleteDays,
    currentStreak,
    longestStreak,
    currentLevel: rankProgress.currentRank.level,
    currentRank: rankProgress.currentRank.name,
    personalBestXp: bestRecord?.finalDailyXp ?? 0,
    personalBestDate: bestRecord?.date ?? null,
    personalBestCompletedTasks: bestRecord?.completedTasks ?? 0,
    personalBestMoneyXp: bestRecord?.moneyXp ?? 0,
    highestCompletedTasksInDay: highestTasksRecord?.completedTasks ?? 0,
    highestCompletedTasksDate: highestTasksRecord?.date ?? null,
    updatedAt: Date.now(),
  };

  await db.userStats.put(stats);

  // Record rank-up achievements
  if (rankProgress.currentRank.level > 1) {
    for (const rank of ranks) {
      if (rank.level > 1 && rank.level <= rankProgress.currentRank.level) {
        const code = `rank_level_${rank.level}`;
        const existingAch = await db.achievements.where('code').equals(code).first();
        if (!existingAch) {
          await db.achievements.add({
            code,
            title: `Reached ${rank.name}`,
            description: `Unlocked Level ${String(rank.level).padStart(2, '0')} (${rank.name}) at ${rank.minXp.toLocaleString('en-IN')} XP.`,
            level: rank.level,
            xpAtUnlock: lifetimeXp,
            unlockedAt: Date.now(),
          });
        }
      }
    }
  }

  return {
    stats,
    rankedUp,
    newRank: rankedUp ? rankProgress.currentRank : undefined,
  };
}

/**
 * Ensures singleton rows exist and reconciles past incomplete days
 * (handles next-day rollover and device date changes safely).
 */
export async function initializeDatabase(): Promise<void> {
  const todayStr = getLocalDateString();
  await db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      let settings = await db.settings.get('primary');
      if (!settings) {
        settings = createDefaultSettings();
        await db.settings.put(settings);
      } else if (settings.lastActiveDate !== todayStr) {
        await db.settings.update('primary', { lastActiveDate: todayStr });
      }

      const existingStats = await db.userStats.get('primary');
      if (!existingStats) {
        await db.userStats.put(createDefaultStats());
      }

      // Ensure today has a record entry
      const todayRec = await db.dailyRecords.get(todayStr);
      if (!todayRec) {
        await recomputeDailyRecordInTx(todayStr, todayStr, 0);
      }

      // Reconcile any records whose status might have changed due to date shift
      const allRecords = await db.dailyRecords.toArray();
      for (const rec of allRecords) {
        if (rec.date < todayStr && rec.status === 'in_progress') {
          await recomputeDailyRecordInTx(rec.date, todayStr, 0);
        } else if (rec.date === todayStr && rec.status === 'incomplete') {
          await recomputeDailyRecordInTx(rec.date, todayStr, 0);
        }
      }

      await recomputeUserStatsInTx(todayStr);
    }
  );
}

export async function addTask(input: {
  title: string;
  description?: string;
  date?: string;
}): Promise<MutationResult> {
  const title = input.title.trim();
  if (!title) throw new Error('Task title is required.');
  const todayStr = getLocalDateString();
  const targetDate = input.date ?? todayStr;

  return db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      await db.tasks.add({
        title,
        description: input.description?.trim() || undefined,
        date: targetDate,
        completed: false,
        xpValue: TASK_XP_VALUE,
        createdAt: Date.now(),
      });
      await recomputeDailyRecordInTx(targetDate, todayStr, 0);
      const { rankedUp, newRank } = await recomputeUserStatsInTx(todayStr);
      return { rankedUp, newRank };
    }
  );
}

export async function updateTask(
  id: number,
  updates: { title: string; description?: string }
): Promise<void> {
  const title = updates.title.trim();
  if (!title) throw new Error('Task title cannot be empty.');
  const existing = await db.tasks.get(id);
  if (!existing) throw new Error('Task not found.');
  await db.tasks.update(id, {
    title,
    description: updates.description?.trim() || undefined,
  });
}

export async function toggleTaskCompletion(id: number): Promise<MutationResult> {
  const todayStr = getLocalDateString();
  return db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const task = await db.tasks.get(id);
      if (!task) throw new Error('Task not found.');

      const prevRec = await db.dailyRecords.get(task.date);
      const nextCompleted = !task.completed;

      await db.tasks.update(id, {
        completed: nextCompleted,
        completedAt: nextCompleted ? Date.now() : undefined,
      });

      const updatedRec = await recomputeDailyRecordInTx(task.date, todayStr, 0);
      const { rankedUp, newRank } = await recomputeUserStatsInTx(todayStr);

      const justCompletedDay =
        prevRec?.status !== 'completed' && updatedRec.status === 'completed';

      return {
        rankedUp,
        newRank,
        dayCompleted: justCompletedDay,
        awardedTodayXp: justCompletedDay
          ? updatedRec.awardedTaskXp + updatedRec.completionBonus
          : undefined,
      };
    }
  );
}

export async function deleteTask(id: number): Promise<MutationResult> {
  const todayStr = getLocalDateString();
  return db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const task = await db.tasks.get(id);
      if (!task) return { rankedUp: false };
      await db.tasks.delete(id);
      const prevRec = await db.dailyRecords.get(task.date);
      const updatedRec = await recomputeDailyRecordInTx(task.date, todayStr, 0);
      const { rankedUp, newRank } = await recomputeUserStatsInTx(todayStr);
      const justCompletedDay =
        prevRec?.status !== 'completed' && updatedRec.status === 'completed';
      return {
        rankedUp,
        newRank,
        dayCompleted: justCompletedDay,
        awardedTodayXp: justCompletedDay
          ? updatedRec.awardedTaskXp + updatedRec.completionBonus
          : undefined,
      };
    }
  );
}

export async function deleteTasksForDate(date: string): Promise<number> {
  const todayStr = getLocalDateString();
  return db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const count = await db.tasks.where('date').equals(date).delete();
      await recomputeDailyRecordInTx(date, todayStr, 0);
      await recomputeUserStatsInTx(todayStr);
      return count;
    }
  );
}

export async function addEarning(input: {
  amount: number;
  source: string;
  date: string;
  description?: string;
  transactionId?: string;
}): Promise<MutationResult & { transactionId: string }> {
  const amount = Number(input.amount);
  const source = input.source.trim();
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Enter a valid INR amount greater than zero.');
  }
  if (!source) {
    throw new Error('Income source is required.');
  }

  const todayStr = getLocalDateString();
  const txId = input.transactionId ?? generateTransactionId();

  return db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      // Prevent duplicate transaction ID
      const existingByTx = await db.earnings.where('transactionId').equals(txId).first();
      if (existingByTx) {
        throw new Error('Duplicate earning transaction detected.');
      }

      // Prevent accidental rapid double-submission (identical amount + source + date within 5s)
      const recentSame = await db.earnings
        .where('date')
        .equals(input.date)
        .filter(
          (e) =>
            e.amount === amount &&
            e.source.toLowerCase() === source.toLowerCase() &&
            Date.now() - e.createdAt < 5000
        )
        .first();
      if (recentSame) {
        throw new Error('This earning entry was just recorded. Duplicate submission blocked.');
      }

      await db.earnings.add({
        transactionId: txId,
        amount,
        source,
        date: input.date,
        description: input.description?.trim() || undefined,
        xpAwarded: EARNING_XP_VALUE,
        createdAt: Date.now(),
      });

      await recomputeDailyRecordInTx(input.date, todayStr, EARNING_XP_VALUE);
      const { rankedUp, newRank } = await recomputeUserStatsInTx(todayStr);

      return { rankedUp, newRank, transactionId: txId };
    }
  );
}

/**
 * Editing an earning entry NEVER awards additional XP and NEVER modifies awarded moneyXp.
 */
export async function updateEarning(
  id: number,
  updates: {
    amount: number;
    source: string;
    date: string;
    description?: string;
  }
): Promise<void> {
  const amount = Number(updates.amount);
  const source = updates.source.trim();
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Enter a valid INR amount greater than zero.');
  }
  if (!source) {
    throw new Error('Income source is required.');
  }

  const todayStr = getLocalDateString();
  await db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const existing = await db.earnings.get(id);
      if (!existing) throw new Error('Earning entry not found.');
      const oldDate = existing.date;

      await db.earnings.update(id, {
        amount,
        source,
        date: updates.date,
        description: updates.description?.trim() || undefined,
        updatedAt: Date.now(),
      });

      // Only update INR totals (delta = 0 for moneyXp)
      await recomputeDailyRecordInTx(oldDate, todayStr, 0);
      if (updates.date !== oldDate) {
        await recomputeDailyRecordInTx(updates.date, todayStr, 0);
      }
      await recomputeUserStatsInTx(todayStr);
    }
  );
}

/**
 * Deleting an earning removes the financial entry from history without silently
 * removing already-awarded 500 XP from dailyRecords.moneyXp / lifetimeXp.
 */
export async function deleteEarning(id: number): Promise<void> {
  const todayStr = getLocalDateString();
  await db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const existing = await db.earnings.get(id);
      if (!existing) return;
      await db.earnings.delete(id);
      // moneyXpDelta = 0 preserves immutable awarded XP ledger
      await recomputeDailyRecordInTx(existing.date, todayStr, 0);
      await recomputeUserStatsInTx(todayStr);
    }
  );
}

export async function updateSettings(partial: Partial<Omit<AppSettings, 'id'>>): Promise<void> {
  const todayStr = getLocalDateString();
  await db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const current = (await db.settings.get('primary')) ?? createDefaultSettings();
      const next: AppSettings = {
        ...current,
        ...partial,
        id: 'primary',
        rankThresholds: partial.rankThresholds
          ? normalizeRanks(partial.rankThresholds)
          : current.rankThresholds,
      };
      await db.settings.put(next);
      if (partial.rankThresholds) {
        await recomputeUserStatsInTx(todayStr);
      }
    }
  );
}

export async function resetAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      const currentSettings = await db.settings.get('primary');
      const keepTheme = currentSettings?.theme ?? 'dark';

      await db.tasks.clear();
      await db.dailyRecords.clear();
      await db.earnings.clear();
      await db.userStats.clear();
      await db.achievements.clear();
      await db.settings.clear();

      const freshSettings = createDefaultSettings();
      freshSettings.theme = keepTheme;
      await db.settings.put(freshSettings);
      await db.userStats.put(createDefaultStats());
      await recomputeDailyRecordInTx(getLocalDateString(), getLocalDateString(), 0);
    }
  );
}

export async function reconcileDateRollover(): Promise<void> {
  await initializeDatabase();
}
