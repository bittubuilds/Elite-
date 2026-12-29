import React, { useRef, useState } from 'react';
import {
  Award,
  Bell,
  Download,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { Achievement, AppSettings, BackupPayload, RankConfig, UserStats } from '../db/types';
import { exportBackupJSON, restoreBackupJSON, validateBackupJSON } from '../db/backup';
import { formatINR, formatNumber, formatShortDate } from '../lib/dates';
import { DEFAULT_RANKS, getRankProgress } from '../lib/ranks';
import {
  getNotificationPermission,
  isNotificationSupported,
  requestNotificationPermission,
  sendLocalNotification,
} from '../lib/notifications';
import { PWAInstallButton } from './PWAInstallButton';
import { ConfirmDialog } from './ConfirmDialog';
import { ModalSheet } from './ModalSheet';

interface ProfileScreenProps {
  stats: UserStats;
  settings: AppSettings;
  achievements: Achievement[];
  onUpdateSettings: (partial: Partial<Omit<AppSettings, 'id'>>) => Promise<void>;
  onResetAllData: () => Promise<void>;
  onNotify: (text: string, tone?: 'default' | 'error' | 'success') => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  stats,
  settings,
  achievements,
  onUpdateSettings,
  onResetAllData,
  onNotify,
}) => {
  const rankInfo = getRankProgress(stats.lifetimeXp, settings.rankThresholds);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayNameDraft, setDisplayNameDraft] = useState(settings.displayName);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [pendingImport, setPendingImport] = useState<{
    payload: BackupPayload;
    summary: {
      tasksCount: number;
      recordsCount: number;
      earningsCount: number;
      achievementsCount: number;
      exportedAt: string;
    };
  } | null>(null);
  const [importing, setImporting] = useState(false);

  const [showThresholdModal, setShowThresholdModal] = useState(false);
  const [draftThresholds, setDraftThresholds] = useState<RankConfig[]>(settings.rankThresholds);
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  const [notifPerm, setNotifPerm] = useState(getNotificationPermission());

  const handleSaveName = async () => {
    const trimmed = displayNameDraft.trim() || 'Operator';
    await onUpdateSettings({ displayName: trimmed });
    onNotify('Display name updated.', 'success');
  };

  const handleToggleTheme = async (theme: 'dark' | 'light') => {
    await onUpdateSettings({ theme });
  };

  const handleNotificationToggle = async () => {
    if (!isNotificationSupported()) {
      onNotify('Notifications are not supported in this browser.', 'error');
      return;
    }

    if (settings.notificationsEnabled) {
      await onUpdateSettings({ notificationsEnabled: false, dailyReminderEnabled: false });
      onNotify('Notifications disabled.');
      return;
    }

    const permission = await requestNotificationPermission();
    setNotifPerm(permission);
    if (permission === 'granted') {
      await onUpdateSettings({ notificationsEnabled: true });
      sendLocalNotification(
        'ELITE TRACKER',
        'Notifications enabled for rank-ups and task completion milestones.',
        'elite-enabled'
      );
      onNotify('Notifications enabled.', 'success');
    } else {
      onNotify('Notification permission denied in browser settings.', 'error');
    }
  };

  const handleExport = async () => {
    try {
      const { filename, json } = await exportBackupJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify(`Exported ${filename}`, 'success');
    } catch {
      onNotify('Failed to export backup.', 'error');
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = validateBackupJSON(text);
      if (!result.valid || !result.payload || !result.summary) {
        onNotify(result.error ?? 'Invalid backup file.', 'error');
        return;
      }
      setPendingImport({ payload: result.payload, summary: result.summary });
    } catch {
      onNotify('Could not read the selected file.', 'error');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      await restoreBackupJSON(pendingImport.payload);
      setPendingImport(null);
      onNotify('Backup restored successfully.', 'success');
    } catch {
      onNotify('Failed to restore backup data.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetAllData();
      setShowResetDialog(false);
      onNotify('All application data cleared.', 'default');
    } catch {
      onNotify('Failed to reset data.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleSaveThresholds = async () => {
    for (let i = 0; i < draftThresholds.length; i++) {
      const val = draftThresholds[i].minXp;
      if (!Number.isFinite(val) || val < 0) {
        setThresholdError('All thresholds must be non-negative numbers.');
        return;
      }
      if (i === 0 && val !== 0) {
        setThresholdError('Level 01 (ROOKIE) must start at 0 XP.');
        return;
      }
      if (i > 0 && val <= draftThresholds[i - 1].minXp) {
        setThresholdError(`Level 0${i + 1} must be higher than Level 0${i}.`);
        return;
      }
    }
    setThresholdError(null);
    await onUpdateSettings({ rankThresholds: draftThresholds });
    setShowThresholdModal(false);
    onNotify('Rank thresholds updated.', 'success');
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-2xl">
          Profile
        </h1>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-[#999999]">
          Identity, lifetime statistics, preferences, and local backup.
        </p>
      </div>

      {/* Identity Card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs text-neutral-500 dark:text-[#999999]">
              ELITE Identity · Level {String(rankInfo.currentRank.level).padStart(2, '0')}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
              {settings.displayName}
            </h2>
            <p className="mt-1 font-mono text-sm text-neutral-600 dark:text-[#999999]">
              {rankInfo.currentRank.name} · {formatNumber(stats.lifetimeXp)} Lifetime XP
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={displayNameDraft}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              maxLength={40}
              aria-label="Display name"
              className="h-11 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:focus:border-white sm:w-44"
            />
            <button
              type="button"
              onClick={handleSaveName}
              className="h-11 shrink-0 whitespace-nowrap rounded-xl border border-neutral-300 px-4 text-xs font-medium text-neutral-950 transition-colors hover:bg-neutral-100 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
            >
              Save
            </button>
          </div>
        </div>
      </section>

      {/* PWA Install Card */}
      <PWAInstallButton
        variant="card"
        onInstalled={() => onNotify('ELITE TRACKER installed.', 'success')}
      />

      {/* Lifetime Statistics */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
        <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
          Lifetime Statistics
        </h2>
        <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Lifetime XP</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {formatNumber(stats.lifetimeXp)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Total Money Earned</p>
            <p className="mt-1 truncate font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {formatINR(stats.totalLifetimeEarnings)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Tasks Completed</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.totalTasksCompleted}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Successful Days</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.totalSuccessfulDays}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Longest Streak</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.longestStreak}d
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Personal Best XP</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {formatNumber(stats.personalBestXp)}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Earning Entries</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.totalEarningEntries}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Incomplete Days</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-neutral-950 dark:text-white">
              {stats.totalIncompleteDays}
            </p>
          </div>
        </div>
      </section>

      {/* Rank Ladder */}
      <section className="rounded-2xl border border-neutral-200 bg-white dark:border-[#303030] dark:bg-[#141414]">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-[#242424]">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Rank Progression Ladder
          </h2>
          <button
            type="button"
            onClick={() => {
              setDraftThresholds(settings.rankThresholds.map((r) => ({ ...r })));
              setThresholdError(null);
              setShowThresholdModal(true);
            }}
            className="text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-950 dark:text-[#999999] dark:hover:text-white"
          >
            Configure XP
          </button>
        </div>
        <ul className="divide-y divide-neutral-200 dark:divide-[#242424]">
          {settings.rankThresholds.map((r) => {
            const unlocked = stats.lifetimeXp >= r.minXp;
            const current = r.level === rankInfo.currentRank.level;
            return (
              <li
                key={r.level}
                className={`flex items-center justify-between px-5 py-3.5 text-sm ${
                  current ? 'bg-neutral-100 dark:bg-[#1C1C1C]' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs tabular-nums text-neutral-500 dark:text-[#666666]">
                    {String(r.level).padStart(2, '0')}
                  </span>
                  <span
                    className={`font-medium ${
                      unlocked
                        ? 'text-neutral-950 dark:text-white'
                        : 'text-neutral-400 dark:text-[#666666]'
                    }`}
                  >
                    {r.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                  <span className="text-neutral-500 dark:text-[#666666]">
                    {formatNumber(r.minXp)} XP
                  </span>
                  <span className={unlocked ? 'text-neutral-950 dark:text-white' : 'text-neutral-400 dark:text-[#555555]'}>
                    {current ? 'Current' : unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Achievements */}
      <section className="rounded-2xl border border-neutral-200 bg-white dark:border-[#303030] dark:bg-[#141414]">
        <div className="flex items-center gap-2 border-b border-neutral-200 px-5 py-4 dark:border-[#242424]">
          <Award className="h-4 w-4 text-neutral-900 dark:text-white" strokeWidth={1.75} />
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Achievements ({achievements.length})
          </h2>
        </div>
        {achievements.length === 0 ? (
          <p className="px-5 py-6 text-xs text-neutral-500 dark:text-[#666666]">
            Rank-up milestones are permanently recorded here as you advance beyond Rookie.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-200 dark:divide-[#242424]">
            {[...achievements]
              .sort((a, b) => b.unlockedAt - a.unlockedAt)
              .map((ach) => (
                <li key={ach.code} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-neutral-950 dark:text-white">{ach.title}</p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-[#666666]">{ach.description}</p>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-neutral-500 dark:text-[#666666]">
                    {formatShortDate(
                      `${new Date(ach.unlockedAt).getFullYear()}-${String(
                        new Date(ach.unlockedAt).getMonth() + 1
                      ).padStart(2, '0')}-${String(new Date(ach.unlockedAt).getDate()).padStart(2, '0')}`
                    )}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>

      {/* Preferences */}
      <section className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
        <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
          Preferences
        </h2>

        {/* Theme */}
        <div className="flex flex-col gap-3 border-b border-neutral-200 pb-5 dark:border-[#242424] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-neutral-950 dark:text-white">Theme</p>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">Default is dark monochrome.</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-[#242424] dark:bg-[#1C1C1C] sm:w-fit">
            <button
              type="button"
              onClick={() => handleToggleTheme('dark')}
              className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                settings.theme === 'dark'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-[#080808]'
                  : 'text-neutral-600 dark:text-[#999999]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => handleToggleTheme('light')}
              className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                settings.theme === 'light'
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'text-neutral-600 dark:text-[#999999]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
          </div>
        </div>

        {/* Daily reset reference */}
        <div className="flex flex-col gap-3 border-b border-neutral-200 pb-5 dark:border-[#242424] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-neutral-950 dark:text-white">
              Daily Reset Reference
            </p>
            <p className="text-xs text-neutral-500 dark:text-[#666666]">
              Records always follow your local calendar date (00:00 midnight rollover).
            </p>
          </div>
          <select
            value={settings.dailyResetHour}
            onChange={(e) => onUpdateSettings({ dailyResetHour: Number(e.target.value) })}
            aria-label="Daily reminder rollover reference"
            className="h-11 rounded-xl border border-neutral-300 bg-neutral-50 px-3 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:focus:border-white"
          >
            <option value={0}>00:00 (Midnight)</option>
            <option value={4}>04:00 (Early Morning)</option>
            <option value={5}>05:00</option>
            <option value={6}>06:00</option>
          </select>
        </div>

        {/* Notifications */}
        <div className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-neutral-950 dark:text-white">
                Notifications
              </p>
              <p className="text-xs text-neutral-500 dark:text-[#666666]">
                Optional reminders for incomplete tasks, day completion, and rank-ups.
                {notifPerm === 'unsupported' && ' (Not supported on this browser.)'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleNotificationToggle}
              className={`flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 text-xs font-medium transition-colors ${
                settings.notificationsEnabled
                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-[#080808]'
                  : 'border-neutral-300 text-neutral-950 hover:bg-neutral-100 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              {settings.notificationsEnabled ? 'Enabled' : 'Enable Notifications'}
            </button>
          </div>

          {settings.notificationsEnabled && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-neutral-700 dark:text-[#CCCCCC]">
                <input
                  type="checkbox"
                  checked={settings.dailyReminderEnabled}
                  onChange={(e) => onUpdateSettings({ dailyReminderEnabled: e.target.checked })}
                  className="h-4 w-4 accent-neutral-950 dark:accent-white"
                />
                Daily incomplete progress reminder
              </label>
              <input
                type="time"
                value={settings.reminderTime}
                onChange={(e) => onUpdateSettings({ reminderTime: e.target.value })}
                aria-label="Reminder time"
                className="h-10 rounded-lg border border-neutral-300 bg-neutral-50 px-3 font-mono text-xs text-neutral-950 dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white"
              />
            </div>
          )}
        </div>
      </section>

      {/* Data Storage & Backup */}
      <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#303030] dark:bg-[#141414]">
        <div>
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Data Backup & Storage
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-[#999999]">
            All data is stored locally in IndexedDB so the app works completely offline. Local browser storage is not guaranteed permanent — clearing browser site data can erase your records. Export JSON backups regularly.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
          >
            <Download className="h-4 w-4" />
            Export Backup (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-neutral-300 px-4 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-100 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
          >
            <Upload className="h-4 w-4" />
            Import Backup (JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFileChange}
            className="hidden"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4 dark:border-[#242424]">
          <a
            href="/elite-tracker-source.zip"
            download="elite-tracker-source.zip"
            className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border border-neutral-300 px-4 text-xs font-medium text-neutral-900 transition-colors hover:border-neutral-950 hover:bg-neutral-100 dark:border-[#303030] dark:text-white dark:hover:border-white dark:hover:bg-[#1C1C1C]"
          >
            <Download className="h-3.5 w-3.5" />
            Download App Source File (ZIP)
          </a>
          <button
            type="button"
            onClick={() => setShowResetDialog(true)}
            className="flex h-11 items-center gap-2 rounded-xl border border-neutral-300 px-4 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-[#303030] dark:text-[#999999] dark:hover:border-white dark:hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset Application Data
          </button>
        </div>
      </section>

      {/* Restore Confirmation Dialog */}
      <ConfirmDialog
        open={!!pendingImport}
        onClose={() => setPendingImport(null)}
        onConfirm={handleConfirmImport}
        loading={importing}
        title="Restore Backup Data"
        confirmLabel="Overwrite & Restore"
        message={
          pendingImport
            ? `This will replace all current local records with the backup containing ${pendingImport.summary.tasksCount} tasks, ${pendingImport.summary.recordsCount} daily records, ${pendingImport.summary.earningsCount} earnings, and ${pendingImport.summary.achievementsCount} achievements. Continue?`
            : ''
        }
      />

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        open={showResetDialog}
        onClose={() => setShowResetDialog(false)}
        onConfirm={handleConfirmReset}
        loading={resetting}
        destructive
        requireTextMatch="RESET"
        title="Reset All Data"
        confirmLabel="Reset Everything"
        message="This permanently erases all tasks, daily records, earnings, achievements, streaks, and lifetime XP from this device. Export a backup first if you want to keep your history."
      />

      {/* Configurable Rank Thresholds Modal */}
      <ModalSheet
        open={showThresholdModal}
        onClose={() => setShowThresholdModal(false)}
        title="Configure Rank Thresholds"
        subtitle="Set lifetime XP required for each rank"
      >
        <div className="space-y-4">
          <div className="space-y-3">
            {draftThresholds.map((r, idx) => (
              <div key={r.level} className="flex items-center justify-between gap-3">
                <label className="text-xs font-medium text-neutral-700 dark:text-[#CCCCCC]">
                  {String(r.level).padStart(2, '0')} · {r.name}
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={idx === 0}
                  value={r.minXp}
                  onChange={(e) => {
                    const nextVal = Math.max(0, Math.floor(Number(e.target.value) || 0));
                    setDraftThresholds((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, minXp: nextVal } : item))
                    );
                  }}
                  className="h-10 w-28 rounded-lg border border-neutral-300 bg-neutral-50 px-3 text-right font-mono text-xs tabular-nums text-neutral-950 disabled:opacity-50 dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white"
                />
              </div>
            ))}
          </div>

          {thresholdError && (
            <p className="text-xs font-medium text-neutral-950 dark:text-white">
              {thresholdError}
            </p>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setDraftThresholds(DEFAULT_RANKS.map((r) => ({ ...r })));
                setThresholdError(null);
              }}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-neutral-300 px-3 text-xs font-medium text-neutral-700 dark:border-[#303030] dark:text-[#999999]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Defaults
            </button>
            <button
              type="button"
              onClick={handleSaveThresholds}
              className="h-11 flex-1 rounded-xl bg-neutral-950 text-sm font-semibold text-white dark:bg-white dark:text-[#080808]"
            >
              Save Thresholds
            </button>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
