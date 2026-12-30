import { access, readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { runWithSystem } from '../db/context.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById } from './user.js';
import { listMessagesForUser } from './chat.js';
import { listDateMatchesForUser } from './dateMatch.js';
import { sendPushToUser } from '../realtime/push.js';
import { notifyMatchHealthAlarm } from '../realtime/notifications.js';

export type HealthZone = 'full' | 'good' | 'low' | 'critical';

export interface MatchHealthState {
  userId: string;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  snoozeUntil: string | null;
  alarmOff: boolean;
  lastAlarmAt: string | null;
  lastPushAt: string | null;
  simulatedIdleSince: string | null;
}

export interface MatchHealthSnapshot {
  percent: number;
  zone: HealthZone;
  lastActivityAt: string | null;
  lastMatchAt: string | null;
  lastChatAt: string | null;
  lastDateAt: string | null;
  idleHours: number;
  graceHours: number;
  refillHint: string;
  alarmDue: boolean;
  alarmActive: boolean;
  alarmOff: boolean;
  snoozeUntil: string | null;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  shortcuts: Array<{ id: 'voicespeed' | 'dailyreels'; label: string }>;
}

const GRACE_HOURS = 24;
const DROP_PER_HOUR = 5;
const LOW_AT = 40;
const CRITICAL_AT = 20;
const ALARM_REPEAT_MS = 90_000;
const PUSH_REPEAT_MS = 10 * 60_000;
const SNOOZE_MINUTES = 30;

const PATH_CANDIDATES = [
  join(process.cwd(), 'data', 'match-health.json'),
  join(process.cwd(), 'server', 'data', 'match-health.json'),
];

function emptyState(userId: string): MatchHealthState {
  return {
    userId,
    soundEnabled: true,
    vibrateEnabled: true,
    snoozeUntil: null,
    alarmOff: false,
    lastAlarmAt: null,
    lastPushAt: null,
    simulatedIdleSince: null,
  };
}

async function storePath(): Promise<string> {
  for (const path of PATH_CANDIDATES) {
    try {
      await access(path);
      return path;
    } catch {
      /* next */
    }
  }
  const cwd = process.cwd().replace(/\\/g, '/');
  return cwd.endsWith('/server') ? PATH_CANDIDATES[0] : PATH_CANDIDATES[1];
}

async function readJson(): Promise<MatchHealthState[]> {
  try {
    const parsed = JSON.parse(await readFile(await storePath(), 'utf8')) as { states?: MatchHealthState[] };
    return Array.isArray(parsed.states) ? parsed.states : [];
  } catch {
    return [];
  }
}

async function writeJson(states: MatchHealthState[]): Promise<void> {
  await writeJsonFile(await storePath(), { states });
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function later(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

async function getState(userId: string): Promise<MatchHealthState> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM match_health_state WHERE user_id = $1', [userId]);
    const row = res.rows[0];
    if (!row) return emptyState(userId);
    return {
      userId,
      soundEnabled: row.sound_enabled !== false,
      vibrateEnabled: row.vibrate_enabled !== false,
      snoozeUntil: toIso(row.snooze_until),
      alarmOff: Boolean(row.alarm_off),
      lastAlarmAt: toIso(row.last_alarm_at),
      lastPushAt: toIso(row.last_push_at),
      simulatedIdleSince: toIso(row.simulated_idle_since),
    };
  }
  return (await readJson()).find((row) => row.userId === userId) || emptyState(userId);
}

async function saveState(state: MatchHealthState): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO match_health_state (
         user_id, sound_enabled, vibrate_enabled, snooze_until, alarm_off, last_alarm_at, last_push_at, simulated_idle_since, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         sound_enabled = EXCLUDED.sound_enabled,
         vibrate_enabled = EXCLUDED.vibrate_enabled,
         snooze_until = EXCLUDED.snooze_until,
         alarm_off = EXCLUDED.alarm_off,
         last_alarm_at = EXCLUDED.last_alarm_at,
         last_push_at = EXCLUDED.last_push_at,
         simulated_idle_since = EXCLUDED.simulated_idle_since,
         updated_at = NOW()`,
      [
        state.userId,
        state.soundEnabled,
        state.vibrateEnabled,
        state.snoozeUntil,
        state.alarmOff,
        state.lastAlarmAt,
        state.lastPushAt,
        state.simulatedIdleSince,
      ]
    );
    return;
  }
  const states = await readJson();
  const idx = states.findIndex((row) => row.userId === state.userId);
  if (idx >= 0) states[idx] = state;
  else states.push(state);
  await writeJson(states);
}

async function activityTimes(userId: string): Promise<{
  lastMatchAt: string | null;
  lastChatAt: string | null;
  lastDateAt: string | null;
  lastActivityAt: string | null;
}> {
  const messages = await listMessagesForUser(userId).catch(() => []);
  let lastMatchAt: string | null = null;
  let lastChatAt: string | null = null;
  let lastDateAt: string | null = null;
  for (const msg of messages) {
    const at = toIso(msg.createdAt);
    if (!at) continue;
    if (msg.kind === 'system') lastMatchAt = later(lastMatchAt, at);
    else if (msg.kind === 'date_invite') lastDateAt = later(lastDateAt, at);
    else lastChatAt = later(lastChatAt, at);
  }
  const dates = await listDateMatchesForUser(userId).catch(() => []);
  for (const match of dates) {
    if (['scheduled', 'completed', 'picking_idea', 'awaiting_accept'].includes(match.status)) {
      lastDateAt = later(lastDateAt, toIso(match.updatedAt) || toIso(match.scheduledAt) || toIso(match.createdAt));
      lastMatchAt = later(lastMatchAt, toIso(match.createdAt));
    }
  }
  try {
    const { listReelMatchesForHealth } = await import('./videoDiscovery.js');
    const reelAt = await listReelMatchesForHealth(userId);
    lastMatchAt = later(lastMatchAt, reelAt);
  } catch {
    /* optional */
  }
  return {
    lastMatchAt,
    lastChatAt,
    lastDateAt,
    lastActivityAt: later(later(lastMatchAt, lastChatAt), lastDateAt),
  };
}

function zoneFor(percent: number): HealthZone {
  if (percent >= 100) return 'full';
  if (percent > LOW_AT) return 'good';
  if (percent > CRITICAL_AT) return 'low';
  return 'critical';
}

function percentFromIdle(idleMs: number): number {
  const graceMs = GRACE_HOURS * 3600_000;
  if (idleMs <= graceMs) return 100;
  const hoursPast = (idleMs - graceMs) / 3600_000;
  return Math.max(0, Math.round(100 - hoursPast * DROP_PER_HOUR));
}

function alarmIsActive(state: MatchHealthState, percent: number, now: number): boolean {
  if (percent > LOW_AT) return false;
  if (state.alarmOff) return false;
  if (state.snoozeUntil && new Date(state.snoozeUntil).getTime() > now) return false;
  return true;
}

function alarmIsDue(state: MatchHealthState, percent: number, now: number): boolean {
  if (!alarmIsActive(state, percent, now)) return false;
  if (state.lastAlarmAt && now - new Date(state.lastAlarmAt).getTime() < ALARM_REPEAT_MS) return false;
  return true;
}

export async function getMatchHealth(userId: string): Promise<MatchHealthSnapshot> {
  return runWithSystem(async () => {
    const state = await getState(userId);
    const times = await activityTimes(userId);
    const now = Date.now();
    let lastActivityAt = times.lastActivityAt;
    if (state.simulatedIdleSince && process.env.NODE_ENV !== 'production') {
      lastActivityAt = state.simulatedIdleSince;
    }
    if (!lastActivityAt) {
      const user = await getUserById(userId);
      lastActivityAt = toIso((user as { createdAt?: string } | null)?.createdAt) || new Date(now - GRACE_HOURS * 3600_000).toISOString();
    }
    const idleMs = Math.max(0, now - new Date(lastActivityAt).getTime());
    const percent = percentFromIdle(idleMs);
    if (percent > LOW_AT && (state.alarmOff || state.snoozeUntil || state.lastAlarmAt)) {
      state.alarmOff = false;
      state.snoozeUntil = null;
      await saveState(state);
    }
    return {
      percent,
      zone: zoneFor(percent),
      lastActivityAt,
      lastMatchAt: times.lastMatchAt,
      lastChatAt: times.lastChatAt,
      lastDateAt: times.lastDateAt,
      idleHours: Math.round((idleMs / 3600_000) * 10) / 10,
      graceHours: GRACE_HOURS,
      refillHint: 'Matches, chats, and dates refill this bar to 100%.',
      alarmDue: alarmIsDue(state, percent, now),
      alarmActive: alarmIsActive(state, percent, now),
      alarmOff: state.alarmOff,
      snoozeUntil: state.snoozeUntil,
      soundEnabled: state.soundEnabled,
      vibrateEnabled: state.vibrateEnabled,
      shortcuts: [
        { id: 'voicespeed', label: 'Blind Voice Speed Date' },
        { id: 'dailyreels', label: 'Daily Activity Reels' },
      ],
    };
  });
}

export async function updateMatchHealthPrefs(
  userId: string,
  body: { soundEnabled?: boolean; vibrateEnabled?: boolean }
): Promise<MatchHealthSnapshot> {
  await runWithSystem(async () => {
    const state = await getState(userId);
    if (typeof body.soundEnabled === 'boolean') state.soundEnabled = body.soundEnabled;
    if (typeof body.vibrateEnabled === 'boolean') state.vibrateEnabled = body.vibrateEnabled;
    await saveState(state);
  });
  return getMatchHealth(userId);
}

export async function snoozeMatchHealthAlarm(userId: string, minutes = SNOOZE_MINUTES): Promise<MatchHealthSnapshot> {
  await runWithSystem(async () => {
    const state = await getState(userId);
    const wait = Math.max(5, Math.min(180, Number(minutes) || SNOOZE_MINUTES));
    state.snoozeUntil = new Date(Date.now() + wait * 60_000).toISOString();
    state.alarmOff = false;
    state.lastAlarmAt = new Date().toISOString();
    await saveState(state);
  });
  return getMatchHealth(userId);
}

export async function turnOffMatchHealthAlarm(userId: string): Promise<MatchHealthSnapshot> {
  await runWithSystem(async () => {
    const state = await getState(userId);
    state.alarmOff = true;
    state.snoozeUntil = null;
    state.lastAlarmAt = new Date().toISOString();
    await saveState(state);
  });
  return getMatchHealth(userId);
}

export async function ackMatchHealthAlarm(userId: string): Promise<MatchHealthSnapshot> {
  await runWithSystem(async () => {
    const state = await getState(userId);
    state.lastAlarmAt = new Date().toISOString();
    await saveState(state);
  });
  return getMatchHealth(userId);
}

export async function simulateMatchHealthIdle(userId: string, hours: number): Promise<MatchHealthSnapshot> {
  if (process.env.NODE_ENV === 'production') throw new Error('Not available.');
  await runWithSystem(async () => {
    const state = await getState(userId);
    const idleHours = Math.max(GRACE_HOURS + 1, Number(hours) || 36);
    state.simulatedIdleSince = new Date(Date.now() - idleHours * 3600_000).toISOString();
    state.alarmOff = false;
    state.snoozeUntil = null;
    state.lastAlarmAt = null;
    await saveState(state);
  });
  return getMatchHealth(userId);
}

export async function clearMatchHealthSimulation(userId: string): Promise<MatchHealthSnapshot> {
  await runWithSystem(async () => {
    const state = await getState(userId);
    state.simulatedIdleSince = null;
    await saveState(state);
  });
  return getMatchHealth(userId);
}

export async function tickMatchHealthAlarms(): Promise<void> {
  const users = await getAllUsers();
  const now = Date.now();
  for (const user of users) {
    if (!user?.id || user.isPaused) continue;
    try {
      const snap = await getMatchHealth(user.id);
      if (snap.percent > LOW_AT || snap.alarmOff) continue;
      if (snap.snoozeUntil && new Date(snap.snoozeUntil).getTime() > now) continue;
      const state = await getState(user.id);
      if (state.lastPushAt && now - new Date(state.lastPushAt).getTime() < PUSH_REPEAT_MS) continue;
      const title = snap.zone === 'critical' ? 'Dating Health critical' : 'Dating Health is low';
      const body = 'Your Match Health Bar needs a refill. Open Voice Speed Date or Daily Reels, or snooze the alarm.';
      notifyMatchHealthAlarm(user.id, { percent: snap.percent, zone: snap.zone, title, body });
      await sendPushToUser(
        user.id,
        {
          title,
          body,
          data: { type: 'match_health_alarm', vibrate: snap.vibrateEnabled ? '1' : '0' },
        },
        'matches'
      );
      state.lastPushAt = new Date().toISOString();
      await saveState(state);
    } catch (err) {
      console.error('Match health alarm tick:', err);
    }
  }
}

export async function deleteMatchHealthForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    if (usePostgres()) {
      await query('DELETE FROM match_health_state WHERE user_id = $1', [userId]);
      return;
    }
    await writeJson((await readJson()).filter((row) => row.userId !== userId));
  });
}
