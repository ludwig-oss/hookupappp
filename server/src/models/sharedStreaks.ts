import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { runWithSystem } from '../db/context.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById } from './user.js';
import { getActiveRelationship, getPartnerId } from './relationship.js';
import { getMutualMatches } from './discover.js';
import { getInterestsForUser } from './activity.js';
import { listBuzzesInvolving } from './connections.js';
import { listInnerCircle } from './circlePrivacy.js';
import { listDoubleDateLinks } from './sideTwist.js';
import { checkContent } from '../utils/moderation.js';
import {
  buildMonthCatalog,
  currentMonthBatch,
  nextMonthBatch,
  PLAYABLE_GAME_KINDS,
  type ActivityAudience,
  type ActivityCategory,
  type ActivityStatus,
  type GameKind,
  type SharedActivitySeed,
} from '../data/sharedActivityCatalog.js';

export type StreakKind = 'friend' | 'couple';
export type StreakStatus = 'pending' | 'active' | 'ended';

export interface SharedActivity {
  id: string;
  title: string;
  description: string;
  audience: ActivityAudience;
  category: ActivityCategory;
  gameKind: GameKind;
  monthBatch: string;
  status: ActivityStatus;
  source: 'catalog' | 'community';
  creatorUserId: string | null;
  creatorName: string | null;
  payload: Record<string, unknown>;
  timesPlayed: number;
  createdAt: string;
  approvedAt: string | null;
}

export interface SharedStreak {
  id: string;
  userA: string;
  userB: string;
  kind: StreakKind;
  status: StreakStatus;
  streakCount: number;
  longestStreak: number;
  lastCompletedAt: string | null;
  lastCompletedDay: string | null;
  windowExpiresAt: string | null;
  freezeUntil: string | null;
  freezeTokens: number;
  recoverUntil: string | null;
  recoverUsedAt: string | null;
  previousStreak: number;
  requestedBy: string;
  createdAt: string;
}

export interface SharedStreakSession {
  id: string;
  streakId: string;
  dayKey: string;
  activityId: string;
  expiresAt: string;
  userADone: boolean;
  userBDone: boolean;
  userAPayload: Record<string, unknown> | null;
  userBPayload: Record<string, unknown> | null;
  completedAt: string | null;
  isRecovery: boolean;
}

interface MonthUnlock {
  monthBatch: string;
  unlockedAt: string;
  activityCount: number;
}

interface JsonStore {
  activities: SharedActivity[];
  streaks: SharedStreak[];
  sessions: SharedStreakSession[];
  months: MonthUnlock[];
}

export interface EligiblePartner {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  kinds: StreakKind[];
  reason: string;
}

const PATH = join(process.cwd(), 'server', 'data', 'shared-streaks.json');
const DAY_MS = 24 * 60 * 60 * 1000;
const RECOVER_MS = 12 * 60 * 60 * 1000;

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function pairIds(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function emptyStore(): JsonStore {
  return { activities: [], streaks: [], sessions: [], months: [] };
}

async function readJson(): Promise<JsonStore> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8')) as Partial<JsonStore>;
    return {
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      streaks: Array.isArray(parsed.streaks) ? parsed.streaks : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      months: Array.isArray(parsed.months) ? parsed.months : [],
    };
  } catch {
    return emptyStore();
  }
}

async function writeJson(store: JsonStore): Promise<void> {
  await writeJsonFile(PATH, store);
}

function mapActivity(row: Record<string, unknown>): SharedActivity {
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    audience: row.audience as ActivityAudience,
    category: row.category as ActivityCategory,
    gameKind: row.game_kind as GameKind,
    monthBatch: String(row.month_batch),
    status: row.status as ActivityStatus,
    source: row.source === 'community' ? 'community' : 'catalog',
    creatorUserId: row.creator_user_id ? String(row.creator_user_id) : null,
    creatorName: row.creator_name ? String(row.creator_name) : null,
    payload: (row.payload && typeof row.payload === 'object' ? row.payload : {}) as Record<string, unknown>,
    timesPlayed: Number(row.times_played || 0),
    createdAt: new Date(String(row.created_at)).toISOString(),
    approvedAt: row.approved_at ? new Date(String(row.approved_at)).toISOString() : null,
  };
}

function mapStreak(row: Record<string, unknown>): SharedStreak {
  return {
    id: String(row.id),
    userA: String(row.user_a),
    userB: String(row.user_b),
    kind: row.kind === 'couple' ? 'couple' : 'friend',
    status: (row.status as StreakStatus) || 'pending',
    streakCount: Number(row.streak_count || 0),
    longestStreak: Number(row.longest_streak || 0),
    lastCompletedAt: row.last_completed_at ? new Date(String(row.last_completed_at)).toISOString() : null,
    lastCompletedDay: row.last_completed_day ? String(row.last_completed_day) : null,
    windowExpiresAt: row.window_expires_at ? new Date(String(row.window_expires_at)).toISOString() : null,
    freezeUntil: row.freeze_until ? new Date(String(row.freeze_until)).toISOString() : null,
    freezeTokens: Number(row.freeze_tokens ?? 1),
    recoverUntil: row.recover_until ? new Date(String(row.recover_until)).toISOString() : null,
    recoverUsedAt: row.recover_used_at ? new Date(String(row.recover_used_at)).toISOString() : null,
    previousStreak: Number(row.previous_streak || 0),
    requestedBy: String(row.requested_by),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function parsePayload(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null;
    } catch {
      return null;
    }
  }
  return typeof value === 'object' ? value as Record<string, unknown> : null;
}

function mapSession(row: Record<string, unknown>): SharedStreakSession {
  return {
    id: String(row.id),
    streakId: String(row.streak_id),
    dayKey: String(row.day_key),
    activityId: String(row.activity_id),
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    userADone: Boolean(row.user_a_done),
    userBDone: Boolean(row.user_b_done),
    userAPayload: parsePayload(row.user_a_payload),
    userBPayload: parsePayload(row.user_b_payload),
    completedAt: row.completed_at ? new Date(String(row.completed_at)).toISOString() : null,
    isRecovery: Boolean(row.is_recovery),
  };
}

function seedToActivity(seed: SharedActivitySeed): SharedActivity {
  const now = new Date().toISOString();
  return {
    ...seed,
    creatorUserId: null,
    creatorName: 'Hookup',
    timesPlayed: 0,
    createdAt: now,
    approvedAt: now,
  };
}

async function listActivitiesRaw(): Promise<SharedActivity[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM shared_activities');
    return res.rows.map((row) => mapActivity(row as Record<string, unknown>));
  }
  return (await readJson()).activities;
}

async function saveActivity(activity: SharedActivity): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO shared_activities (
         id, title, description, audience, category, game_kind, month_batch, status, source,
         creator_user_id, creator_name, payload, times_played, created_at, approved_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title, description = EXCLUDED.description, status = EXCLUDED.status,
         times_played = EXCLUDED.times_played, approved_at = EXCLUDED.approved_at, payload = EXCLUDED.payload`,
      [
        activity.id, activity.title, activity.description, activity.audience, activity.category,
        activity.gameKind, activity.monthBatch, activity.status, activity.source, activity.creatorUserId,
        activity.creatorName, JSON.stringify(activity.payload), activity.timesPlayed, activity.createdAt, activity.approvedAt,
      ]
    );
    return;
  }
  const store = await readJson();
  const idx = store.activities.findIndex((row) => row.id === activity.id);
  if (idx >= 0) store.activities[idx] = activity;
  else store.activities.push(activity);
  await writeJson(store);
}

async function saveMonth(unlock: MonthUnlock): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO shared_activity_months (month_batch, unlocked_at, activity_count)
       VALUES ($1,$2,$3)
       ON CONFLICT (month_batch) DO UPDATE SET activity_count = EXCLUDED.activity_count, unlocked_at = EXCLUDED.unlocked_at`,
      [unlock.monthBatch, unlock.unlockedAt, unlock.activityCount]
    );
    return;
  }
  const store = await readJson();
  const idx = store.months.findIndex((row) => row.monthBatch === unlock.monthBatch);
  if (idx >= 0) store.months[idx] = unlock;
  else store.months.push(unlock);
  await writeJson(store);
}

async function getMonth(monthBatch: string): Promise<MonthUnlock | null> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM shared_activity_months WHERE month_batch = $1', [monthBatch]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      monthBatch: String(row.month_batch),
      unlockedAt: new Date(row.unlocked_at).toISOString(),
      activityCount: Number(row.activity_count || 0),
    };
  }
  return (await readJson()).months.find((row) => row.monthBatch === monthBatch) || null;
}

export async function ensureMonthUnlocked(monthBatch = currentMonthBatch()): Promise<MonthUnlock> {
  return runWithSystem(async () => {
    const existing = await getMonth(monthBatch);
    const catalog = buildMonthCatalog(monthBatch, 120);
    if (existing && existing.activityCount >= 100) return existing;
    const current = await listActivitiesRaw();
    const have = new Set(current.map((row) => row.id));
    for (const seed of catalog) {
      if (!have.has(seed.id)) await saveActivity(seedToActivity(seed));
    }
    const unlock: MonthUnlock = {
      monthBatch,
      unlockedAt: existing?.unlockedAt || new Date().toISOString(),
      activityCount: catalog.length,
    };
    await saveMonth(unlock);
    return unlock;
  });
}

export async function rotateMonthlyActivities(): Promise<{ current: MonthUnlock; next: MonthUnlock }> {
  const current = await ensureMonthUnlocked(currentMonthBatch());
  const next = await ensureMonthUnlocked(nextMonthBatch());
  return { current, next };
}

async function listStreaksRaw(): Promise<SharedStreak[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM shared_streaks');
    return res.rows.map((row) => mapStreak(row as Record<string, unknown>));
  }
  return (await readJson()).streaks;
}

async function saveStreak(streak: SharedStreak): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO shared_streaks (
         id, user_a, user_b, kind, status, streak_count, longest_streak, last_completed_at, last_completed_day,
         window_expires_at, freeze_until, freeze_tokens, recover_until, recover_used_at, previous_streak, requested_by, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status, streak_count = EXCLUDED.streak_count, longest_streak = EXCLUDED.longest_streak,
         last_completed_at = EXCLUDED.last_completed_at, last_completed_day = EXCLUDED.last_completed_day,
         window_expires_at = EXCLUDED.window_expires_at, freeze_until = EXCLUDED.freeze_until,
         freeze_tokens = EXCLUDED.freeze_tokens, recover_until = EXCLUDED.recover_until,
         recover_used_at = EXCLUDED.recover_used_at, previous_streak = EXCLUDED.previous_streak`,
      [
        streak.id, streak.userA, streak.userB, streak.kind, streak.status, streak.streakCount, streak.longestStreak,
        streak.lastCompletedAt, streak.lastCompletedDay, streak.windowExpiresAt, streak.freezeUntil, streak.freezeTokens,
        streak.recoverUntil, streak.recoverUsedAt, streak.previousStreak, streak.requestedBy, streak.createdAt,
      ]
    );
    return;
  }
  const store = await readJson();
  const idx = store.streaks.findIndex((row) => row.id === streak.id);
  if (idx >= 0) store.streaks[idx] = streak;
  else store.streaks.push(streak);
  await writeJson(store);
}

async function listSessionsRaw(): Promise<SharedStreakSession[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM shared_streak_sessions');
    return res.rows.map((row) => mapSession(row as Record<string, unknown>));
  }
  return (await readJson()).sessions;
}

async function saveSession(session: SharedStreakSession): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO shared_streak_sessions (
         id, streak_id, day_key, activity_id, expires_at, user_a_done, user_b_done,
         user_a_payload, user_b_payload, completed_at, is_recovery
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
         user_a_done = EXCLUDED.user_a_done, user_b_done = EXCLUDED.user_b_done,
         user_a_payload = EXCLUDED.user_a_payload, user_b_payload = EXCLUDED.user_b_payload,
         completed_at = EXCLUDED.completed_at, expires_at = EXCLUDED.expires_at`,
      [
        session.id, session.streakId, session.dayKey, session.activityId, session.expiresAt,
        session.userADone, session.userBDone, session.userAPayload ? JSON.stringify(session.userAPayload) : null,
        session.userBPayload ? JSON.stringify(session.userBPayload) : null, session.completedAt, session.isRecovery,
      ]
    );
    return;
  }
  const store = await readJson();
  const idx = store.sessions.findIndex((row) => row.id === session.id);
  if (idx >= 0) store.sessions[idx] = session;
  else store.sessions.push(session);
  await writeJson(store);
}

function isFrozen(streak: SharedStreak, now = Date.now()): boolean {
  return Boolean(streak.freezeUntil && new Date(streak.freezeUntil).getTime() > now);
}

function urgencyFor(expiresAt: string | null): 'calm' | 'soon' | 'urgent' | 'critical' | 'expired' {
  if (!expiresAt) return 'calm';
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'expired';
  if (ms < 60 * 60 * 1000) return 'critical';
  if (ms < 6 * 60 * 60 * 1000) return 'urgent';
  if (ms < 12 * 60 * 60 * 1000) return 'soon';
  return 'calm';
}

async function applyExpiry(streak: SharedStreak): Promise<SharedStreak> {
  if (streak.status !== 'active') return streak;
  const now = Date.now();
  const expires = streak.windowExpiresAt ? new Date(streak.windowExpiresAt).getTime() : 0;
  if (!expires || expires > now) return streak;
  if (isFrozen(streak, now)) {
    streak.windowExpiresAt = new Date(now + DAY_MS).toISOString();
    await saveStreak(streak);
    return streak;
  }
  if (streak.recoverUntil && new Date(streak.recoverUntil).getTime() > now) return streak;
  if (streak.streakCount > 0 && !streak.recoverUntil) {
    streak.previousStreak = streak.streakCount;
    streak.recoverUntil = new Date(now + RECOVER_MS).toISOString();
    await saveStreak(streak);
    return streak;
  }
  if (streak.recoverUntil && new Date(streak.recoverUntil).getTime() <= now) {
    streak.streakCount = 0;
    streak.recoverUntil = null;
    streak.windowExpiresAt = new Date(now + DAY_MS).toISOString();
    await saveStreak(streak);
  }
  return streak;
}

export async function expireOverdueStreaks(): Promise<number> {
  return runWithSystem(async () => {
    const streaks = await listStreaksRaw();
    let n = 0;
    for (const streak of streaks) {
      const before = `${streak.streakCount}:${streak.recoverUntil}:${streak.windowExpiresAt}`;
      const next = await applyExpiry({ ...streak });
      const after = `${next.streakCount}:${next.recoverUntil}:${next.windowExpiresAt}`;
      if (before !== after) n += 1;
    }
    return n;
  });
}

async function reverseInnerCircle(userId: string): Promise<string[]> {
  if (usePostgres()) {
    const res = await query<{ user_id: string }>(
      'SELECT user_id FROM inner_circle_links WHERE friend_user_id = $1',
      [userId]
    );
    return res.rows.map((row) => String(row.user_id));
  }
  try {
    const parsed = JSON.parse(await readFile(join(process.cwd(), 'server', 'data', 'inner-circle.json'), 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((row: { friendUserId?: string }) => String(row.friendUserId) === userId).map((row: { userId: string }) => String(row.userId));
  } catch {
    return [];
  }
}

export async function listEligiblePartners(userId: string): Promise<EligiblePartner[]> {
  return runWithSystem(async () => {
    const me = await getUserById(userId);
    if (!me) return [];
    const blocked = new Set((me.blockedUsers || []).map(String));
    const kinds = new Map<string, { kinds: Set<StreakKind>; reasons: string[] }>();
    const add = (id: string, kind: StreakKind, reason: string) => {
      if (!id || id === userId || blocked.has(id)) return;
      const row = kinds.get(id) || { kinds: new Set<StreakKind>(), reasons: [] };
      row.kinds.add(kind);
      if (!row.reasons.includes(reason)) row.reasons.push(reason);
      kinds.set(id, row);
    };

    const rel = await getActiveRelationship(userId);
    if (rel && rel.status === 'active') add(getPartnerId(rel, userId), 'couple', 'Relationship partner');

    for (const id of await getMutualMatches(userId)) add(id, 'couple', 'Match');

    const interests = await getInterestsForUser(userId);
    for (const row of [...interests.sent, ...interests.received]) {
      if (row.status !== 'accepted') continue;
      add(row.fromUserId === userId ? row.toUserId : row.fromUserId, 'couple', 'Match');
    }

    for (const buzz of await listBuzzesInvolving(userId)) {
      if (buzz.status !== 'accepted') continue;
      add(buzz.fromUserId === userId ? buzz.toUserId : buzz.fromUserId, 'couple', 'Match');
    }

    for (const link of await listInnerCircle(userId)) add(link.friendUserId, 'friend', 'Trusted friends');
    for (const id of await reverseInnerCircle(userId)) add(id, 'friend', 'Trusted friends');
    for (const id of me.closeFriendIds || []) add(String(id), 'friend', 'Close friend');

    const users = await getAllUsers();
    for (const other of users) {
      if ((other.closeFriendIds || []).map(String).includes(userId)) add(String(other.id), 'friend', 'Close friend');
    }

    for (const link of await listDoubleDateLinks(userId)) {
      if (link.status === 'ended') continue;
      add(link.userA === userId ? link.userB : link.userA, 'friend', 'Double date friend');
    }

    const out: EligiblePartner[] = [];
    for (const [id, meta] of kinds) {
      const user = await getUserById(id);
      if (!user || user.isPaused) continue;
      if ((user.blockedUsers || []).map(String).includes(userId)) continue;
      out.push({
        id,
        name: user.name,
        username: user.username,
        profilePicture: user.profilePicture || null,
        kinds: [...meta.kinds],
        reason: meta.reasons[0] || 'Connection',
      });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  });
}

async function assertEligible(userId: string, otherId: string, kind: StreakKind): Promise<void> {
  const partners = await listEligiblePartners(userId);
  const found = partners.find((row) => row.id === otherId);
  if (!found) throw new Error('You can start a streak with a friend, match, or partner.');
  if (!found.kinds.includes(kind) && !(kind === 'friend' && found.kinds.includes('couple'))) {
    throw new Error(kind === 'couple' ? 'Couple streaks need a match or partner.' : 'Friend streaks need a friend connection.');
  }
}

export async function requestStreak(userId: string, otherUserId: string, kind: StreakKind): Promise<SharedStreak> {
  if (userId === otherUserId) throw new Error('Pick someone else.');
  await assertEligible(userId, otherUserId, kind);
  const [userA, userB] = pairIds(userId, otherUserId);
  const existing = (await runWithSystem(() => listStreaksRaw())).find(
    (row) => row.userA === userA && row.userB === userB && row.kind === kind && row.status !== 'ended'
  );
  if (existing) {
    if (existing.status === 'pending' && existing.requestedBy !== userId) {
      return acceptStreak(userId, existing.id);
    }
    return existing;
  }
  const now = new Date();
  const streak: SharedStreak = {
    id: newId('streak'),
    userA,
    userB,
    kind,
    status: 'pending',
    streakCount: 0,
    longestStreak: 0,
    lastCompletedAt: null,
    lastCompletedDay: null,
    windowExpiresAt: null,
    freezeUntil: null,
    freezeTokens: 1,
    recoverUntil: null,
    recoverUsedAt: null,
    previousStreak: 0,
    requestedBy: userId,
    createdAt: now.toISOString(),
  };
  await runWithSystem(() => saveStreak(streak));
  return streak;
}

export async function acceptStreak(userId: string, streakId: string): Promise<SharedStreak> {
  const streak = await getStreakForUser(userId, streakId);
  if (streak.status === 'active') return streak;
  if (streak.status !== 'pending') throw new Error('This streak is no longer pending.');
  if (streak.requestedBy === userId) throw new Error('Wait for the other person to accept.');
  streak.status = 'active';
  streak.windowExpiresAt = new Date(Date.now() + DAY_MS).toISOString();
  await runWithSystem(() => saveStreak(streak));
  return streak;
}

export async function declineStreak(userId: string, streakId: string): Promise<void> {
  const streak = await getStreakForUser(userId, streakId);
  streak.status = 'ended';
  await runWithSystem(() => saveStreak(streak));
}

async function getStreakForUser(userId: string, streakId: string): Promise<SharedStreak> {
  const streak = (await runWithSystem(() => listStreaksRaw())).find((row) => row.id === streakId);
  if (!streak || (streak.userA !== userId && streak.userB !== userId)) throw new Error('Streak not found.');
  return applyExpiry(streak);
}

function audienceFits(activity: SharedActivity, kind: StreakKind): boolean {
  return activity.audience === 'both' || activity.audience === kind;
}

async function pickDailyActivity(kind: StreakKind, preferredId?: string): Promise<SharedActivity> {
  await ensureMonthUnlocked();
  const month = currentMonthBatch();
  const all = (await runWithSystem(() => listActivitiesRaw())).filter(
    (row) => row.status === 'approved' && audienceFits(row, kind) && (row.monthBatch === month || row.source === 'community')
  );
  if (preferredId) {
    const preferred = all.find((row) => row.id === preferredId);
    if (preferred) return preferred;
  }
  const playable = all.filter((row) => PLAYABLE_GAME_KINDS.includes(row.gameKind));
  const pool = playable.length ? playable : all;
  if (!pool.length) throw new Error('No activities available this month.');
  const day = todayKey();
  const idx = Math.abs(hashDay(`${kind}:${day}`)) % pool.length;
  return pool[idx];
}

function hashDay(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return h;
}

export async function getOrCreateTodaySession(userId: string, streakId: string, activityId?: string): Promise<{
  streak: SharedStreak;
  session: SharedStreakSession;
  activity: SharedActivity;
}> {
  const streak = await getStreakForUser(userId, streakId);
  if (streak.status !== 'active') throw new Error('Accept the streak before playing.');
  const recovering = Boolean(streak.recoverUntil && new Date(streak.recoverUntil).getTime() > Date.now() && streak.streakCount > 0);
  const dayKey = recovering ? `recover-${todayKey()}` : todayKey();
  const sessions = await runWithSystem(() => listSessionsRaw());
  let session = sessions.find((row) => row.streakId === streak.id && row.dayKey === dayKey) || null;
  if (session && activityId && !session.userADone && !session.userBDone && session.activityId !== activityId) {
    const preferred = await pickDailyActivity(streak.kind, activityId);
    session.activityId = preferred.id;
    await runWithSystem(() => saveSession(session!));
  }
  const activity = session
    ? (await runWithSystem(() => listActivitiesRaw())).find((row) => row.id === session!.activityId)
    : await pickDailyActivity(streak.kind, activityId);
  if (!activity) throw new Error('Today’s activity is missing.');
  if (!session) {
    session = {
      id: newId('session'),
      streakId: streak.id,
      dayKey,
      activityId: activity.id,
      expiresAt: recovering && streak.recoverUntil ? streak.recoverUntil : (streak.windowExpiresAt || new Date(Date.now() + DAY_MS).toISOString()),
      userADone: false,
      userBDone: false,
      userAPayload: null,
      userBPayload: null,
      completedAt: null,
      isRecovery: recovering,
    };
    await runWithSystem(() => saveSession(session!));
  }
  return { streak, session, activity };
}

function sanitizePayload(gameKind: GameKind, raw: unknown): Record<string, unknown> {
  const body = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const text = (value: unknown, max = 280) => String(value || '').trim().slice(0, max);
  if (gameKind === 'two_truths') {
    const statements = Array.isArray(body.statements) ? body.statements.map((item) => text(item, 140)).filter(Boolean).slice(0, 3) : [];
    if (statements.length !== 3) throw new Error('Write three statements.');
    const lieIndex = Number(body.lieIndex);
    if (![0, 1, 2].includes(lieIndex)) throw new Error('Mark which statement is the lie.');
    const guess = body.guessIndex == null || body.guessIndex === '' ? null : Number(body.guessIndex);
    if (guess != null && ![0, 1, 2].includes(guess)) throw new Error('Guess 1, 2, or 3.');
    return { statements, lieIndex, guessIndex: guess };
  }
  if (gameKind === 'would_you_rather') {
    const choice = body.choice === 'B' ? 'B' : body.choice === 'A' ? 'A' : '';
    if (!choice) throw new Error('Pick A or B.');
    return { choice };
  }
  if (gameKind === 'vibe_check') {
    const caption = text(body.caption, 180);
    const emoji = text(body.emoji, 8) || '✨';
    const photo = typeof body.photo === 'string' && body.photo.startsWith('data:image/') ? body.photo.slice(0, 400_000) : '';
    if (!caption && !photo) throw new Error('Add a caption or a photo.');
    return { caption, emoji, photo };
  }
  if (gameKind === 'wingman') {
    const rating = Math.max(1, Math.min(5, Number(body.rating) || 0));
    if (!rating) throw new Error('Rate the prompt from 1 to 5.');
    return { rating, rewrite: text(body.rewrite, 180) };
  }
  if (gameKind === 'twenty_questions' || gameKind === 'compatibility') {
    const answers = Array.isArray(body.answers) ? body.answers.map((item) => text(item, 200)).slice(0, 8) : [];
    if (answers.length < 5 || answers.some((item) => !item)) throw new Error('Answer all five questions.');
    return { answers };
  }
  if (gameKind === 'date_night') {
    const idea = text(body.idea, 200);
    if (!idea) throw new Error('Pick a date idea.');
    return { idea, note: text(body.note, 180) };
  }
  if (gameKind === 'gratitude' || gameKind === 'prompt') {
    const message = text(body.message, 280);
    if (message.length < 8) throw new Error('Write a little more.');
    const mod = checkContent(message);
    if (!mod.allowed) throw new Error('That note needs a rewrite.');
    return { message };
  }
  if (gameKind === 'doodle') {
    const strokes = Array.isArray(body.strokes) ? body.strokes.slice(0, 80) : [];
    if (!strokes.length) throw new Error('Draw something first.');
    return { strokes };
  }
  throw new Error('Unknown activity.');
}

function bothReady(activity: SharedActivity, session: SharedStreakSession): boolean {
  if (!session.userADone || !session.userBDone) return false;
  if (activity.gameKind !== 'two_truths') return true;
  const a = session.userAPayload || {};
  const b = session.userBPayload || {};
  return a.guessIndex != null && b.guessIndex != null;
}

async function completeIfReady(streak: SharedStreak, session: SharedStreakSession, activity: SharedActivity): Promise<SharedStreak> {
  if (!bothReady(activity, session) || session.completedAt) return streak;
  session.completedAt = new Date().toISOString();
  await saveSession(session);
  activity.timesPlayed += 1;
  await saveActivity(activity);

  const now = new Date();
  if (session.isRecovery) {
    streak.streakCount = Math.max(streak.previousStreak, 1);
    streak.recoverUntil = null;
    streak.recoverUsedAt = now.toISOString();
  } else if (streak.lastCompletedDay !== todayKey()) {
    streak.streakCount += 1;
  }
  streak.longestStreak = Math.max(streak.longestStreak, streak.streakCount);
  streak.lastCompletedAt = now.toISOString();
  streak.lastCompletedDay = todayKey();
  streak.windowExpiresAt = new Date(now.getTime() + DAY_MS).toISOString();
  streak.recoverUntil = null;
  if (streak.streakCount > 0 && streak.streakCount % 7 === 0) streak.freezeTokens += 1;
  await saveStreak(streak);
  return streak;
}

export async function submitSession(
  userId: string,
  streakId: string,
  payload: unknown
): Promise<{ streak: SharedStreak; session: SharedStreakSession; activity: SharedActivity; reveal: boolean }> {
  const { streak, session, activity } = await getOrCreateTodaySession(userId, streakId);
  const clean = sanitizePayload(activity.gameKind, payload);
  if (activity.gameKind === 'two_truths') {
    const mine = streak.userA === userId ? session.userAPayload : session.userBPayload;
    if (mine && clean.guessIndex == null) throw new Error('Guess which statement is the lie.');
  }
  if (streak.userA === userId) {
    session.userAPayload = { ...(session.userAPayload || {}), ...clean };
    session.userADone = activity.gameKind === 'two_truths' ? session.userAPayload.guessIndex != null : true;
  } else {
    session.userBPayload = { ...(session.userBPayload || {}), ...clean };
    session.userBDone = activity.gameKind === 'two_truths' ? session.userBPayload.guessIndex != null : true;
  }
  await runWithSystem(() => saveSession(session));
  const nextStreak = await runWithSystem(() => completeIfReady(streak, session, activity));
  const partnerPayload = streak.userA === userId ? session.userBPayload : session.userAPayload;
  const reveal = Boolean(partnerPayload) && (activity.gameKind !== 'two_truths' || (clean.guessIndex != null && (partnerPayload as Record<string, unknown>).guessIndex != null));
  return { streak: nextStreak, session, activity, reveal };
}

export async function freezeSharedStreak(userId: string, streakId: string): Promise<SharedStreak> {
  const streak = await getStreakForUser(userId, streakId);
  if (streak.status !== 'active') throw new Error('Streak is not active.');
  if (isFrozen(streak)) return streak;
  if (streak.freezeTokens <= 0) throw new Error('No freeze tokens left. Keep a 7-day streak to earn another.');
  streak.freezeTokens -= 1;
  streak.freezeUntil = new Date(Date.now() + DAY_MS).toISOString();
  if (streak.windowExpiresAt && new Date(streak.windowExpiresAt).getTime() < Date.now() + DAY_MS) {
    streak.windowExpiresAt = streak.freezeUntil;
  }
  await runWithSystem(() => saveStreak(streak));
  return streak;
}

function publicPartnerPayload(activity: SharedActivity, mine: Record<string, unknown> | null, theirs: Record<string, unknown> | null, reveal: boolean) {
  if (!theirs) return null;
  if (activity.gameKind === 'two_truths' && !reveal) {
    return { statements: theirs.statements || [], ready: true };
  }
  return theirs;
}

export async function dashboardFor(userId: string) {
  await rotateMonthlyActivities();
  await expireOverdueStreaks();
  const partners = await listEligiblePartners(userId);
  const streaks = (await runWithSystem(() => listStreaksRaw()))
    .filter((row) => (row.userA === userId || row.userB === userId) && row.status !== 'ended');
  const sessions = await runWithSystem(() => listSessionsRaw());
  const activities = await runWithSystem(() => listActivitiesRaw());
  const month = currentMonthBatch();
  const monthCount = activities.filter((row) => row.monthBatch === month && row.status === 'approved').length;

  const cards = [];
  for (const raw of streaks) {
    const streak = await applyExpiry({ ...raw });
    const otherId = streak.userA === userId ? streak.userB : streak.userA;
    const other = await getUserById(otherId);
    const recovering = Boolean(streak.recoverUntil && new Date(streak.recoverUntil).getTime() > Date.now());
    const dayKey = recovering ? `recover-${todayKey()}` : todayKey();
    const session = sessions.find((row) => row.streakId === streak.id && row.dayKey === dayKey) || null;
    const activity = session ? activities.find((row) => row.id === session.activityId) || null : null;
    const iAmA = streak.userA === userId;
    cards.push({
      streak,
      partner: other ? { id: other.id, name: other.name, username: other.username, profilePicture: other.profilePicture || null } : { id: otherId, name: 'Partner', username: '', profilePicture: null },
      incoming: streak.status === 'pending' && streak.requestedBy !== userId,
      outgoing: streak.status === 'pending' && streak.requestedBy === userId,
      frozen: isFrozen(streak),
      recovering,
      urgency: urgencyFor(recovering ? streak.recoverUntil : streak.windowExpiresAt),
      msRemaining: Math.max(0, new Date((recovering ? streak.recoverUntil : streak.windowExpiresAt) || Date.now()).getTime() - Date.now()),
      session: session ? {
        ...session,
        myDone: iAmA ? session.userADone : session.userBDone,
        partnerDone: iAmA ? session.userBDone : session.userADone,
        myPayload: iAmA ? session.userAPayload : session.userBPayload,
        partnerPayload: publicPartnerPayload(
          activity || ({ gameKind: 'prompt' } as SharedActivity),
          iAmA ? session.userAPayload : session.userBPayload,
          iAmA ? session.userBPayload : session.userAPayload,
          Boolean(session.completedAt)
        ),
      } : null,
      activity,
    });
  }

  const community = activities
    .filter((row) => row.source === 'community' && row.status === 'approved')
    .sort((a, b) => b.timesPlayed - a.timesPlayed || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12);

  const mine = activities.filter((row) => row.creatorUserId === userId).slice(0, 20);
  const featuredIds = new Set([
    `${month}-two-truths`,
    `${month}-wyr-friend`,
    `${month}-wyr-couple`,
    `${month}-vibe-check`,
    `${month}-wingman`,
    `${month}-twenty-q`,
    `${month}-compat`,
    `${month}-date-night`,
    `${month}-gratitude`,
    `${month}-doodle`,
  ]);
  const featured = activities
    .filter((row) => row.monthBatch === month && row.status === 'approved' && row.source === 'catalog' && PLAYABLE_GAME_KINDS.includes(row.gameKind))
    .sort((a, b) => Number(featuredIds.has(b.id)) - Number(featuredIds.has(a.id)) || a.title.localeCompare(b.title))
    .slice(0, 18);

  return {
    monthBatch: month,
    monthActivityCount: monthCount,
    partners,
    streaks: cards,
    community,
    mySuggestions: mine,
    featured,
  };
}

export async function playState(userId: string, streakId: string, activityId?: string) {
  const { streak, session, activity } = await getOrCreateTodaySession(userId, streakId, activityId);
  const iAmA = streak.userA === userId;
  const mine = iAmA ? session.userAPayload : session.userBPayload;
  const theirs = iAmA ? session.userBPayload : session.userAPayload;
  const reveal = Boolean(session.completedAt) || (Boolean(mine) && Boolean(theirs) && activity.gameKind !== 'two_truths');
  return {
    streak,
    activity,
    session: {
      ...session,
      myDone: iAmA ? session.userADone : session.userBDone,
      partnerDone: iAmA ? session.userBDone : session.userADone,
      myPayload: mine,
      partnerPayload: publicPartnerPayload(activity, mine, theirs, Boolean(session.completedAt) || reveal),
    },
    reveal: Boolean(session.completedAt) || reveal,
    recovering: session.isRecovery,
  };
}

export async function suggestActivity(userId: string, input: {
  title?: unknown;
  description?: unknown;
  audience?: unknown;
  category?: unknown;
  gameKind?: unknown;
  payload?: unknown;
}): Promise<SharedActivity> {
  const user = await getUserById(userId);
  if (!user) throw new Error('User not found.');
  const title = String(input.title || '').trim().slice(0, 80);
  const description = String(input.description || '').trim().slice(0, 280);
  if (title.length < 4 || description.length < 8) throw new Error('Add a clearer title and description.');
  const mod = checkContent(`${title} ${description}`);
  if (!mod.allowed) throw new Error('That activity needs a rewrite before it can be reviewed.');
  const audience: ActivityAudience = input.audience === 'couple' || input.audience === 'both' ? input.audience : 'friend';
  const category: ActivityCategory = ['friend', 'couple', 'game', 'prompt'].includes(String(input.category))
    ? (input.category as ActivityCategory)
    : audience === 'couple' ? 'couple' : 'friend';
  const gameKind: GameKind = PLAYABLE_GAME_KINDS.includes(input.gameKind as GameKind) ? (input.gameKind as GameKind) : 'prompt';
  const payload = input.payload && typeof input.payload === 'object' ? (input.payload as Record<string, unknown>) : { prompt: description };
  const activity: SharedActivity = {
    id: newId('community'),
    title,
    description,
    audience,
    category,
    gameKind,
    monthBatch: currentMonthBatch(),
    status: 'pending',
    source: 'community',
    creatorUserId: userId,
    creatorName: user.name,
    payload,
    timesPlayed: 0,
    createdAt: new Date().toISOString(),
    approvedAt: null,
  };
  await runWithSystem(() => saveActivity(activity));
  return activity;
}

export async function listPendingCommunity(): Promise<SharedActivity[]> {
  return runWithSystem(async () => (await listActivitiesRaw()).filter((row) => row.source === 'community' && row.status === 'pending'));
}

export async function decideCommunityActivity(id: string, status: 'approved' | 'rejected'): Promise<SharedActivity> {
  return runWithSystem(async () => {
    const activity = (await listActivitiesRaw()).find((row) => row.id === id);
    if (!activity) throw new Error('Activity not found.');
    activity.status = status;
    activity.approvedAt = status === 'approved' ? new Date().toISOString() : null;
    await saveActivity(activity);
    return activity;
  });
}

export async function recommendCommunity(userId: string, kind?: StreakKind): Promise<SharedActivity[]> {
  await ensureMonthUnlocked();
  const all = (await runWithSystem(() => listActivitiesRaw())).filter((row) => row.status === 'approved');
  const community = all.filter((row) => row.source === 'community' && (!kind || audienceFits(row, kind)));
  const catalog = all.filter((row) => row.source === 'catalog' && row.monthBatch === currentMonthBatch() && (!kind || audienceFits(row, kind)));
  const scored = [...community, ...catalog.slice(0, 8)].sort((a, b) => {
    const score = (row: SharedActivity) => row.timesPlayed * 3 + (row.source === 'community' ? 8 : 0) + (row.creatorUserId === userId ? -2 : 0);
    return score(b) - score(a);
  });
  const seen = new Set<string>();
  return scored.filter((row) => (seen.has(row.id) ? false : (seen.add(row.id), true))).slice(0, 16);
}

export async function deleteSharedStreaksForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    if (usePostgres()) {
      await query('DELETE FROM shared_streak_sessions WHERE streak_id IN (SELECT id FROM shared_streaks WHERE user_a = $1 OR user_b = $1)', [userId]);
      await query('DELETE FROM shared_streaks WHERE user_a = $1 OR user_b = $1', [userId]);
      await query('UPDATE shared_activities SET creator_user_id = NULL WHERE creator_user_id = $1', [userId]);
      return;
    }
    const store = await readJson();
    const gone = new Set(store.streaks.filter((row) => row.userA === userId || row.userB === userId).map((row) => row.id));
    store.streaks = store.streaks.filter((row) => !gone.has(row.id));
    store.sessions = store.sessions.filter((row) => !gone.has(row.streakId));
    store.activities = store.activities.map((row) => (row.creatorUserId === userId ? { ...row, creatorUserId: null } : row));
    await writeJson(store);
  });
}
