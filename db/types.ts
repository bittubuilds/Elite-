export interface Task {
  id?: number;
  title: string;
  description?: string;
  date: string; // Local YYYY-MM-DD
  completed: boolean;
  xpValue: number; // Always 10
  createdAt: number; // Epoch ms
  completedAt?: number; // Epoch ms
}

export type DailyStatus = 'empty' | 'in_progress' | 'completed' | 'incomplete';

export interface DailyRecord {
  date: string; // Primary key YYYY-MM-DD (local)
  totalTasks: number;
  completedTasks: number;
  incompleteTasks: number;
  completionPercentage: number;
  provisionalTaskXp: number;
  awardedTaskXp: number;
  completionBonus: number;
  moneyEarned: number; // INR sum of current entries on this date
  moneyXp: number; // Immutable awarded money XP (500 per unique entry created)
  finalDailyXp: number; // awardedTaskXp + completionBonus + moneyXp
  status: DailyStatus;
  finalized: boolean;
  updatedAt: number;
}

export interface Earning {
  id?: number;
  transactionId: string; // Unique transaction ID
  amount: number; // INR
  source: string;
  date: string; // Local YYYY-MM-DD
  description?: string;
  xpAwarded: number; // Always 500 on creation
  createdAt: number;
  updatedAt?: number;
}

export interface UserStats {
  id: 'primary';
  lifetimeXp: number;
  totalTaskXp: number;
  totalBonusXp: number;
  totalMoneyXp: number;
  totalLifetimeEarnings: number;
  totalEarningEntries: number;
  totalTasksCompleted: number;
  totalSuccessfulDays: number;
  totalIncompleteDays: number;
  currentStreak: number;
  longestStreak: number;
  currentLevel: number;
  currentRank: string;
  personalBestXp: number;
  personalBestDate: string | null;
  personalBestCompletedTasks: number;
  personalBestMoneyXp: number;
  highestCompletedTasksInDay: number;
  highestCompletedTasksDate: string | null;
  updatedAt: number;
}

export interface Achievement {
  id?: number;
  code: string; // Unique key e.g. 'rank_level_2'
  title: string;
  description: string;
  level?: number;
  xpAtUnlock: number;
  unlockedAt: number;
}

export interface RankConfig {
  level: number;
  name: string;
  minXp: number;
}

export interface AppSettings {
  id: 'primary';
  theme: 'dark' | 'light';
  displayName: string;
  dailyResetHour: number; // 0-23, informational reference for local day reset
  notificationsEnabled: boolean;
  dailyReminderEnabled: boolean;
  reminderTime: string; // HH:mm
  rankThresholds: RankConfig[];
  lastActiveDate: string; // Local YYYY-MM-DD
  lastReminderDate: string | null;
}

export interface BackupPayload {
  schemaVersion: number;
  appName: 'ELITE TRACKER';
  exportedAt: string;
  data: {
    tasks: Task[];
    dailyRecords: DailyRecord[];
    earnings: Earning[];
    userStats: UserStats[];
    achievements: Achievement[];
    settings: AppSettings[];
  };
}

export type AppTab = 'dashboard' | 'tasks' | 'earnings' | 'records' | 'profile';

export const TASK_XP_VALUE = 10;
export const DAILY_COMPLETION_BONUS = 15;
export const EARNING_XP_VALUE = 500;
