import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getUserById, updateUserProfile } from './user.js';

export type MomentumAction = 'picks' | 'opener' | 'reply' | 'scene';

export interface DailyMomentumRow {
  userId: string;
  dayKey: string;
  picks: boolean;
  opener: boolean;
  reply: boolean;
  scene: boolean;
  percent: number;
  updatedAt: string;
}

const PATH = join(process.cwd(), 'server', 'data', 'daily-momentum.json');
const WEIGHTS: Record<MomentumAction, number> = { picks: 25, opener: 30, reply: 25, scene: 20 };

function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function yesterdayKey(): string {
  return todayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
}

function percentOf(row: Pick<DailyMomentumRow, 'picks' | 'opener' | 'reply' | 'scene'>): number {
  return (row.picks ? 25 : 0) + (row.opener ? 30 : 0) + (row.reply ? 25 : 0) + (row.scene ? 20 : 0);
}

async function readJson(): Promise<DailyMomentumRow[]> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeJson(rows: DailyMomentumRow[]): Promise<void> {
  await writeJsonFile(PATH, rows);
}

function emptyRow(userId: string, dayKey: string): DailyMomentumRow {
  return {
    userId,
    dayKey,
    picks: false,
    opener: false,
    reply: false,
    scene: false,
    percent: 0,
    updatedAt: new Date().toISOString(),
  };
}

export async function getMomentum(userId: string, dayKey = todayKey()): Promise<DailyMomentumRow> {
  if (usePostgres()) {
    const res = await query<{
      user_id: string;
      day_key: string;
      picks: boolean;
      opener: boolean;
      reply: boolean;
      scene: boolean;
      percent: number;
      updated_at: Date | string;
    }>('SELECT * FROM daily_momentum WHERE user_id = $1 AND day_key = $2', [userId, dayKey]);
    const row = res.rows[0];
    if (!row) return emptyRow(userId, dayKey);
    return {
      userId: row.user_id,
      dayKey: row.day_key,
      picks: row.picks,
      opener: row.opener,
      reply: row.reply,
      scene: row.scene,
      percent: row.percent,
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }
  return (await readJson()).find((row) => row.userId === userId && row.dayKey === dayKey) || emptyRow(userId, dayKey);
}

async function saveMomentum(row: DailyMomentumRow): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO daily_momentum (user_id, day_key, picks, opener, reply, scene, percent, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (user_id, day_key) DO UPDATE SET
         picks = EXCLUDED.picks, opener = EXCLUDED.opener, reply = EXCLUDED.reply,
         scene = EXCLUDED.scene, percent = EXCLUDED.percent, updated_at = EXCLUDED.updated_at`,
      [row.userId, row.dayKey, row.picks, row.opener, row.reply, row.scene, row.percent, row.updatedAt]
    );
    return;
  }
  const rows = await readJson();
  const idx = rows.findIndex((item) => item.userId === row.userId && item.dayKey === row.dayKey);
  if (idx >= 0) rows[idx] = row;
  else rows.push(row);
  await writeJson(rows);
}

async function grantStreakPerks(userId: string, streak: number): Promise<string | null> {
  const user = await getUserById(userId);
  if (!user) return null;
  if (streak === 3) {
    await updateUserProfile(userId, {
      extraChatSlotUntil: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    });
    return '3-day streak: 1 extra active chat slot for 3 days.';
  }
  if (streak === 7) {
    await updateUserProfile(userId, {
      reviveTokens: (user.reviveTokens || 0) + 1,
      visibilityBoostUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    });
    return '7-day streak: 1 chat revive token and a 30-minute profile spotlight.';
  }
  return null;
}

export async function recordMomentum(userId: string, action: MomentumAction): Promise<DailyMomentumRow> {
  const dayKey = todayKey();
  const current = await getMomentum(userId, dayKey);
  if (current[action]) return current;
  const next: DailyMomentumRow = {
    ...current,
    [action]: true,
    updatedAt: new Date().toISOString(),
  };
  next.percent = percentOf(next);
  await saveMomentum(next);

  if (next.percent >= 100) {
    const user = await getUserById(userId);
    const freezeUntil = user?.streakFreezeUntil ? new Date(user.streakFreezeUntil).getTime() : 0;
    const frozen = freezeUntil > Date.now();
    const lastComplete = user?.lastMomentumCompleteDay || null;
    let streak = user?.connectionStreak || 0;
    if (lastComplete !== dayKey) {
      if (lastComplete === yesterdayKey() || frozen) streak += 1;
      else streak = 1;
      await updateUserProfile(userId, {
        connectionStreak: streak,
        lastMomentumCompleteDay: dayKey,
      });
      await grantStreakPerks(userId, streak);
    }
  }
  return next;
}

export async function freezeStreak(userId: string, hours = 48): Promise<{ streakFreezeUntil: string }> {
  const until = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  await updateUserProfile(userId, { streakFreezeUntil: until });
  return { streakFreezeUntil: until };
}

export async function momentumStatus(userId: string) {
  const user = await getUserById(userId);
  const today = await getMomentum(userId);
  return {
    ...today,
    weights: WEIGHTS,
    connectionStreak: user?.connectionStreak || 0,
    streakFreezeUntil: user?.streakFreezeUntil || null,
    extraChatSlotUntil: user?.extraChatSlotUntil || null,
    reviveTokens: user?.reviveTokens || 0,
    spotlightUntil: user?.visibilityBoostUntil || null,
  };
}

export function isThoughtfulOpener(content: string): boolean {
  const text = String(content || '').trim();
  if (text.startsWith('data:audio') || text.startsWith('data:video')) return true;
  const words = text.split(/\s+/).filter(Boolean);
  return words.length >= 4 && text.length >= 16;
}
