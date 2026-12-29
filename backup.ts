import { BackupPayload } from './types';
import { createDefaultSettings, createDefaultStats, db, reconcileDateRollover } from './database';
import { isValidDateString } from '../lib/dates';
import { normalizeRanks } from '../lib/ranks';

export async function exportBackupJSON(): Promise<{ filename: string; json: string; payload: BackupPayload }> {
  const [tasks, dailyRecords, earnings, userStats, achievements, settings] = await Promise.all([
    db.tasks.toArray(),
    db.dailyRecords.toArray(),
    db.earnings.toArray(),
    db.userStats.toArray(),
    db.achievements.toArray(),
    db.settings.toArray(),
  ]);

  const payload: BackupPayload = {
    schemaVersion: 1,
    appName: 'ELITE TRACKER',
    exportedAt: new Date().toISOString(),
    data: {
      tasks,
      dailyRecords,
      earnings,
      userStats,
      achievements,
      settings,
    },
  };

  const dateStamp = new Date();
  const y = dateStamp.getFullYear();
  const m = String(dateStamp.getMonth() + 1).padStart(2, '0');
  const d = String(dateStamp.getDate()).padStart(2, '0');
  const filename = `elite-tracker-backup-${y}-${m}-${d}.json`;

  return { filename, json: JSON.stringify(payload, null, 2), payload };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
  summary?: {
    tasksCount: number;
    recordsCount: number;
    earningsCount: number;
    achievementsCount: number;
    exportedAt: string;
  };
}

export function validateBackupJSON(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'Invalid JSON file. Could not parse backup contents.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup file format is invalid.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.appName !== 'ELITE TRACKER' || typeof obj.schemaVersion !== 'number') {
    return { valid: false, error: 'This file is not a valid ELITE TRACKER backup.' };
  }

  const data = obj.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Backup is missing its data payload.' };
  }

  const requiredTables = ['tasks', 'dailyRecords', 'earnings', 'userStats', 'achievements', 'settings'];
  for (const table of requiredTables) {
    if (!Array.isArray(data[table])) {
      return { valid: false, error: `Backup table "${table}" is missing or corrupted.` };
    }
  }

  // Validate task entries minimally
  const tasks = data.tasks as Record<string, unknown>[];
  for (const t of tasks) {
    if (typeof t.title !== 'string' || typeof t.date !== 'string' || !isValidDateString(t.date)) {
      return { valid: false, error: 'One or more task records in the backup are malformed.' };
    }
  }

  // Validate earnings entries
  const earnings = data.earnings as Record<string, unknown>[];
  const seenTx = new Set<string>();
  for (const e of earnings) {
    if (
      typeof e.transactionId !== 'string' ||
      typeof e.amount !== 'number' ||
      !Number.isFinite(e.amount) ||
      typeof e.date !== 'string' ||
      !isValidDateString(e.date)
    ) {
      return { valid: false, error: 'One or more earning records in the backup are malformed.' };
    }
    if (seenTx.has(e.transactionId)) {
      return { valid: false, error: 'Backup contains duplicate earning transaction IDs.' };
    }
    seenTx.add(e.transactionId);
  }

  const payload = parsed as BackupPayload;
  return {
    valid: true,
    payload,
    summary: {
      tasksCount: payload.data.tasks.length,
      recordsCount: payload.data.dailyRecords.length,
      earningsCount: payload.data.earnings.length,
      achievementsCount: payload.data.achievements.length,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : 'Unknown',
    },
  };
}

export async function restoreBackupJSON(payload: BackupPayload): Promise<void> {
  await db.transaction(
    'rw',
    [db.tasks, db.dailyRecords, db.earnings, db.userStats, db.achievements, db.settings],
    async () => {
      await db.tasks.clear();
      await db.dailyRecords.clear();
      await db.earnings.clear();
      await db.userStats.clear();
      await db.achievements.clear();
      await db.settings.clear();

      if (payload.data.tasks.length > 0) {
        await db.tasks.bulkPut(payload.data.tasks);
      }
      if (payload.data.dailyRecords.length > 0) {
        await db.dailyRecords.bulkPut(payload.data.dailyRecords);
      }
      if (payload.data.earnings.length > 0) {
        await db.earnings.bulkPut(payload.data.earnings);
      }
      if (payload.data.achievements.length > 0) {
        await db.achievements.bulkPut(payload.data.achievements);
      }

      const incomingStats = payload.data.userStats[0];
      await db.userStats.put(
        incomingStats ? { ...createDefaultStats(), ...incomingStats, id: 'primary' } : createDefaultStats()
      );

      const incomingSettings = payload.data.settings[0];
      await db.settings.put(
        incomingSettings
          ? {
              ...createDefaultSettings(),
              ...incomingSettings,
              id: 'primary',
              rankThresholds: normalizeRanks(incomingSettings.rankThresholds),
            }
          : createDefaultSettings()
      );
    }
  );

  await reconcileDateRollover();
}
