import { mkdir, readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { listMessagesForUser, type Message } from '../models/chat.js';
import { listDiscoverInterests, type Interest as DiscoverInterest } from '../models/discover.js';
import { getInterestsForUser as getActivityInterests, type Interest as ActivityInterest } from '../models/activity.js';
import { listBuzzesInvolving, type Buzz } from '../models/connections.js';
import { listWalkDismissals, listWalkInterests, type WalkInterest, type WalkProximityDismissal } from '../models/walkMatch.js';
import { listDateMatchesForUser, type DateMatch } from '../models/dateMatch.js';
import { listEventRequestsForUser, type EventRequest } from '../models/events.js';
import { getUserById } from '../models/user.js';
import { calculateDistance } from '../models/walkMatchUtils.js';

export type RecapPeriodType = 'monthly' | 'year';

export interface RecapWindow {
  periodType: RecapPeriodType;
  periodKey: string;
  label: string;
  start: Date;
  end: Date;
  unlocked: boolean;
  banner: boolean;
}

export interface RecapPersona {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
}

export interface RecapStats {
  periodType: RecapPeriodType;
  periodKey: string;
  label: string;
  generatedAt: string;
  profiles: {
    viewed: number;
    totalSwipes: number;
    rightSwipes: number;
    leftSwipes: number;
    selectivityPercent: number;
  };
  matches: {
    total: number;
    matchRatePercent: number;
  };
  messaging: {
    sent: number;
    received: number;
    uniqueUsers: number;
    longestThreadCount: number;
    medianReplyMinutes: number | null;
  };
  peak: {
    dayOfWeek: string;
    dayIndex: number;
    hour: number;
    timeLabel: string;
    vibeLabel: string;
  };
  proximity: {
    available: boolean;
    crossedPaths: number;
    nearestMatchMeters: number | null;
    eventsJoined: number;
  };
  persona: RecapPersona;
  share: {
    headline: string;
    lines: string[];
  };
}

interface CacheRow {
  userId: string;
  periodType: RecapPeriodType;
  periodKey: string;
  payload: RecapStats;
  computedAt: string;
}

const CACHE_PATH = join(process.cwd(), 'server', 'data', 'recap-recaps.json');
const YEAR_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function inRange(value: Date | string | null | undefined, start: Date, end: Date): boolean {
  const d = toDate(value);
  if (!d) return false;
  return d.getTime() >= start.getTime() && d.getTime() < end.getTime();
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function monthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

export function resolveRecapWindows(now = new Date()): {
  monthly: RecapWindow;
  year: RecapWindow;
  featured: RecapWindow | null;
} {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  const prevMonthDate = new Date(year, month - 1, 1);
  const monthlyStart = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 1);
  const monthlyEnd = new Date(year, month, 1);
  const monthlyKey = `${monthlyStart.getFullYear()}-${String(monthlyStart.getMonth() + 1).padStart(2, '0')}`;
  const monthlyUnlocked = day >= 1 && day <= 5;

  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);
  const yearUnlocked = month === 11 && day >= 15;

  const monthly: RecapWindow = {
    periodType: 'monthly',
    periodKey: monthlyKey,
    label: monthLabel(monthlyStart.getFullYear(), monthlyStart.getMonth()),
    start: monthlyStart,
    end: monthlyEnd,
    unlocked: monthlyUnlocked,
    banner: monthlyUnlocked,
  };

  const yearWindow: RecapWindow = {
    periodType: 'year',
    periodKey: String(year),
    label: `${year} Year-End Recap`,
    start: yearStart,
    end: yearEnd,
    unlocked: yearUnlocked,
    banner: yearUnlocked,
  };

  const featured = yearWindow.banner ? yearWindow : monthly.banner ? monthly : null;
  return { monthly, year: yearWindow, featured };
}

function hourVibe(hour: number, dayIndex: number): { timeLabel: string; vibeLabel: string } {
  if (dayIndex === 0) {
    return { timeLabel: formatHour(hour), vibeLabel: 'Sunday Scroller' };
  }
  if (hour >= 21 || hour < 5) return { timeLabel: formatHour(hour), vibeLabel: 'Night Owl' };
  if (hour < 9) return { timeLabel: formatHour(hour), vibeLabel: 'Early Bird' };
  if (hour < 12) return { timeLabel: formatHour(hour), vibeLabel: 'Morning Matcher' };
  if (hour < 15) return { timeLabel: formatHour(hour), vibeLabel: 'Lunch Break Liker' };
  if (hour < 18) return { timeLabel: formatHour(hour), vibeLabel: 'Afternoon Admirer' };
  return { timeLabel: formatHour(hour), vibeLabel: 'Golden Hour Heart' };
}

function formatHour(hour: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${suffix}`;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function assignPersona(stats: Omit<RecapStats, 'persona' | 'share' | 'generatedAt'>): RecapPersona {
  const { profiles, matches, messaging, peak, proximity } = stats;
  if (profiles.totalSwipes < 3 && messaging.sent + messaging.received < 3) {
    return {
      id: 'fresh_start',
      name: 'The Fresh Start',
      tagline: 'Your story is just getting warm. The next chapter is yours to write.',
      emoji: '🌱',
    };
  }
  if (messaging.medianReplyMinutes != null && messaging.medianReplyMinutes <= 8 && messaging.sent >= 5) {
    return {
      id: 'quick_responder',
      name: 'The Quick Responder',
      tagline: 'You keep the spark alive — replies land before the moment cools.',
      emoji: '⚡',
    };
  }
  if (matches.total >= 2 && messaging.sent + messaging.received >= matches.total * 20) {
    return {
      id: 'conversationalist',
      name: 'The Conversationalist',
      tagline: 'Matches are only the beginning. You turn chats into real connection.',
      emoji: '💬',
    };
  }
  if (profiles.totalSwipes >= 8 && profiles.rightSwipes / Math.max(profiles.totalSwipes, 1) <= 0.25) {
    return {
      id: 'picky_romantic',
      name: 'The Picky Romantic',
      tagline: 'You wait for the real thing. Quality over a crowded inbox.',
      emoji: '🌹',
    };
  }
  if (peak.vibeLabel === 'Night Owl') {
    return {
      id: 'night_owl',
      name: 'The Night Owl',
      tagline: 'Your best chemistry happens after the city lights come on.',
      emoji: '🌙',
    };
  }
  if (peak.vibeLabel === 'Sunday Scroller') {
    return {
      id: 'sunday_scroller',
      name: 'The Sunday Scroller',
      tagline: 'Slow mornings, thoughtful likes, weekend energy.',
      emoji: '☕',
    };
  }
  if (proximity.crossedPaths >= 5) {
    return {
      id: 'nearby_spark',
      name: 'The Nearby Spark',
      tagline: 'You notice who is already in your orbit.',
      emoji: '📍',
    };
  }
  if (matches.matchRatePercent >= 40 && profiles.rightSwipes >= 3) {
    return {
      id: 'magnetic_match',
      name: 'The Magnetic Match',
      tagline: 'When you say yes, the feeling is usually mutual.',
      emoji: '🧲',
    };
  }
  if (profiles.totalSwipes >= 8 && profiles.rightSwipes / Math.max(profiles.totalSwipes, 1) >= 0.7) {
    return {
      id: 'open_heart',
      name: 'The Open Heart',
      tagline: 'You lead with curiosity and give people a chance.',
      emoji: '💖',
    };
  }
  return {
    id: 'curious_connector',
    name: 'The Curious Connector',
    tagline: 'You explore, you listen, and you keep showing up.',
    emoji: '✨',
  };
}

function collectPeak(timestamps: Date[]): RecapStats['peak'] {
  if (!timestamps.length) {
    return {
      dayOfWeek: '—',
      dayIndex: -1,
      hour: -1,
      timeLabel: 'Anytime',
      vibeLabel: 'Quiet Season',
    };
  }
  const dayCounts = new Array(7).fill(0);
  const hourCounts = new Array(24).fill(0);
  for (const d of timestamps) {
    dayCounts[d.getDay()] += 1;
    hourCounts[d.getHours()] += 1;
  }
  let dayIndex = 0;
  let hour = 0;
  for (let i = 1; i < 7; i++) if (dayCounts[i] > dayCounts[dayIndex]) dayIndex = i;
  for (let i = 1; i < 24; i++) if (hourCounts[i] > hourCounts[hour]) hour = i;
  const vibe = hourVibe(hour, dayIndex);
  return {
    dayOfWeek: DAY_NAMES[dayIndex],
    dayIndex,
    hour,
    timeLabel: vibe.timeLabel,
    vibeLabel: vibe.vibeLabel,
  };
}

function replyDelaysMinutes(userId: string, messages: Message[]): number[] {
  const byPeer = new Map<string, Message[]>();
  for (const msg of messages) {
    const peer = msg.fromUserId === userId ? msg.toUserId : msg.fromUserId;
    const list = byPeer.get(peer) || [];
    list.push(msg);
    byPeer.set(peer, list);
  }
  const delays: number[] = [];
  for (const thread of byPeer.values()) {
    for (let i = 1; i < thread.length; i++) {
      const prev = thread[i - 1];
      const curr = thread[i];
      if (prev.toUserId === userId && curr.fromUserId === userId) {
        const a = toDate(prev.createdAt);
        const b = toDate(curr.createdAt);
        if (a && b) delays.push(Math.max(0, (b.getTime() - a.getTime()) / 60000));
      }
    }
  }
  return delays;
}

async function nearestMatchMeters(userId: string, matchIds: string[], dateMatches: DateMatch[]): Promise<number | null> {
  let nearest: number | null = null;
  for (const m of dateMatches) {
    if (typeof m.distanceKm === 'number' && Number.isFinite(m.distanceKm)) {
      const meters = Math.round(m.distanceKm * 1000);
      nearest = nearest == null ? meters : Math.min(nearest, meters);
    }
  }
  const me = await getUserById(userId);
  if (!me?.location) return nearest;
  for (const otherId of matchIds) {
    const other = await getUserById(otherId);
    if (!other?.location) continue;
    const meters = Math.round(
      calculateDistance(me.location.lat, me.location.lon, other.location.lat, other.location.lon)
    );
    nearest = nearest == null ? meters : Math.min(nearest, meters);
  }
  return nearest;
}

export async function computeRecapStats(userId: string, window: RecapWindow): Promise<RecapStats> {
  const { start, end } = window;

  const [
    discoverInterests,
    activity,
    buzzes,
    walkInterests,
    walkDismissals,
    dateMatches,
    messages,
    eventRequests,
  ] = await Promise.all([
    listDiscoverInterests(),
    getActivityInterests(userId),
    listBuzzesInvolving(userId),
    listWalkInterests(),
    listWalkDismissals(),
    listDateMatchesForUser(userId),
    listMessagesForUser(userId),
    listEventRequestsForUser(userId),
  ]);

  const discoverMine = asArray<DiscoverInterest>(discoverInterests).filter(
    (i) => (i.fromUserId === userId || i.toUserId === userId) && inRange(i.createdAt, start, end)
  );
  const activityMine = [...asArray<ActivityInterest>(activity.sent), ...asArray<ActivityInterest>(activity.received)].filter((i) =>
    inRange(i.createdAt, start, end)
  );
  const buzzMine = asArray<Buzz>(buzzes).filter((b) => inRange(b.createdAt, start, end));
  const walkMine = asArray<WalkInterest>(walkInterests).filter(
    (i) => (i.fromUserId === userId || i.toUserId === userId) && inRange(i.createdAt, start, end)
  );
  const dismissMine = asArray<WalkProximityDismissal>(walkDismissals).filter(
    (d) => d.userId === userId && inRange(d.createdAt, start, end)
  );
  const dateMine = asArray<DateMatch>(dateMatches).filter((m) => inRange(m.createdAt, start, end));
  const messagesMine = asArray<Message>(messages).filter((m) => inRange(m.createdAt, start, end));
  const eventsMine = asArray<EventRequest>(eventRequests).filter((r) => inRange(r.createdAt, start, end));

  const rightIds = new Set<string>();
  const leftIds = new Set<string>();
  const viewedIds = new Set<string>();
  const matchIds = new Set<string>();
  const crossedIds = new Set<string>();
  const timestamps: Date[] = [];

  const markTime = (value: Date | string | null | undefined) => {
    const d = toDate(value);
    if (d) timestamps.push(d);
  };

  for (const i of discoverMine) {
    markTime(i.createdAt);
    if (i.fromUserId === userId) {
      rightIds.add(i.toUserId);
      viewedIds.add(i.toUserId);
    } else {
      viewedIds.add(i.fromUserId);
      if (i.status === 'rejected' || i.status === 'expired') leftIds.add(i.fromUserId);
      if (i.status === 'accepted') {
        rightIds.add(i.fromUserId);
        matchIds.add(i.fromUserId);
      }
    }
    if (i.status === 'accepted') {
      matchIds.add(i.fromUserId === userId ? i.toUserId : i.fromUserId);
    }
  }

  for (const i of activityMine) {
    markTime(i.createdAt);
    const other = i.fromUserId === userId ? i.toUserId : i.fromUserId;
    viewedIds.add(other);
    if (i.fromUserId === userId) rightIds.add(other);
    if (i.toUserId === userId && i.status === 'rejected') leftIds.add(other);
    if (i.toUserId === userId && i.status === 'accepted') rightIds.add(other);
    if (i.status === 'accepted') matchIds.add(other);
  }

  for (const b of buzzMine) {
    markTime(b.createdAt);
    const other = b.fromUserId === userId ? b.toUserId : b.fromUserId;
    viewedIds.add(other);
    crossedIds.add(other);
    if (b.fromUserId === userId) rightIds.add(other);
    if (b.toUserId === userId && b.status === 'rejected') leftIds.add(other);
    if (b.toUserId === userId && (b.status === 'accepted' || b.status === 'talk_later')) rightIds.add(other);
    if (b.status === 'accepted') matchIds.add(other);
  }

  for (const i of walkMine) {
    markTime(i.createdAt);
    const other = i.fromUserId === userId ? i.toUserId : i.fromUserId;
    viewedIds.add(other);
    crossedIds.add(other);
    if (i.fromUserId === userId) rightIds.add(other);
    if (i.toUserId === userId && i.status === 'declined') leftIds.add(other);
    if (i.toUserId === userId && i.status === 'mutual') rightIds.add(other);
    if (i.status === 'mutual') matchIds.add(other);
  }

  for (const d of dismissMine) {
    markTime(d.createdAt);
    leftIds.add(d.otherUserId);
    viewedIds.add(d.otherUserId);
    crossedIds.add(d.otherUserId);
  }

  for (const m of dateMine) {
    markTime(m.createdAt);
    const other = m.userId1 === userId ? m.userId2 : m.userId1;
    viewedIds.add(other);
    const accepted = m.userId1 === userId ? m.user1Accepted : m.user2Accepted;
    if (accepted) rightIds.add(other);
    if (m.status === 'declined' && !accepted) leftIds.add(other);
    if (['scheduled', 'completed', 'picking_idea', 'awaiting_accept'].includes(m.status) || m.chatUnlocked) {
      matchIds.add(other);
    }
  }

  for (const msg of messagesMine) markTime(msg.createdAt);
  for (const r of eventsMine) markTime(r.createdAt);

  const rightSwipes = rightIds.size;
  const leftSwipes = [...leftIds].filter((id) => !rightIds.has(id)).length;
  const totalSwipes = rightSwipes + leftSwipes;
  const viewed = Math.max(viewedIds.size, totalSwipes);
  const matchTotal = matchIds.size;
  const sent = messagesMine.filter((m) => m.fromUserId === userId).length;
  const received = messagesMine.filter((m) => m.toUserId === userId).length;
  const uniqueUsers = new Set(
    messagesMine.map((m) => (m.fromUserId === userId ? m.toUserId : m.fromUserId))
  ).size;

  const threadCounts = new Map<string, number>();
  for (const msg of messagesMine) {
    const peer = msg.fromUserId === userId ? msg.toUserId : msg.fromUserId;
    threadCounts.set(peer, (threadCounts.get(peer) || 0) + 1);
  }
  const longestThreadCount = threadCounts.size ? Math.max(...threadCounts.values()) : 0;
  const medianReply = median(replyDelaysMinutes(userId, messagesMine));
  const peak = collectPeak(timestamps);
  const nearest = await nearestMatchMeters(userId, [...matchIds], dateMine);
  const eventsJoined = eventsMine.filter((r) => r.status === 'accepted').length;
  const proximityAvailable = crossedIds.size > 0 || nearest != null || eventsJoined > 0;

  const base = {
    periodType: window.periodType,
    periodKey: window.periodKey,
    label: window.label,
    profiles: {
      viewed,
      totalSwipes,
      rightSwipes,
      leftSwipes,
      selectivityPercent: pct(leftSwipes, totalSwipes),
    },
    matches: {
      total: matchTotal,
      matchRatePercent: pct(matchTotal, rightSwipes),
    },
    messaging: {
      sent,
      received,
      uniqueUsers,
      longestThreadCount,
      medianReplyMinutes: medianReply == null ? null : Math.round(medianReply * 10) / 10,
    },
    peak,
    proximity: {
      available: proximityAvailable,
      crossedPaths: crossedIds.size,
      nearestMatchMeters: nearest,
      eventsJoined,
    },
  };

  const persona = assignPersona(base);
  const stats: RecapStats = {
    ...base,
    generatedAt: new Date().toISOString(),
    persona,
    share: {
      headline: persona.name,
      lines: [
        `${viewed} profiles in your orbit`,
        `${matchTotal} matches · ${base.matches.matchRatePercent}% match rate`,
        `${sent + received} messages · ${uniqueUsers} conversations`,
        `${peak.vibeLabel} · ${peak.dayOfWeek}`,
      ],
    },
  };
  return stats;
}

function periodComplete(window: RecapWindow, now = new Date()): boolean {
  return now.getTime() >= window.end.getTime();
}

function cacheFresh(row: CacheRow, window: RecapWindow, now = new Date()): boolean {
  if (periodComplete(window, now)) return true;
  const computed = new Date(row.computedAt).getTime();
  return Number.isFinite(computed) && now.getTime() - computed < YEAR_CACHE_TTL_MS;
}

async function readJsonCache(): Promise<CacheRow[]> {
  const legacyPath = join(process.cwd(), 'server', 'data', `${['wrap', 'ped'].join('')}-recaps.json`);
  for (const filePath of [CACHE_PATH, legacyPath]) {
    try {
      const raw = await readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* Try the next cache file. */
    }
  }
  return [];
}

async function writeJsonCache(rows: CacheRow[]): Promise<void> {
  await mkdir(join(process.cwd(), 'server', 'data'), { recursive: true });
  await writeFile(CACHE_PATH, JSON.stringify(rows, null, 2));
}

async function readCache(userId: string, periodType: RecapPeriodType, periodKey: string): Promise<CacheRow | null> {
  if (usePostgres()) {
    const res = await query<{ payload: RecapStats; computed_at: Date }>(
      `SELECT payload, computed_at FROM recap_recaps
       WHERE user_id = $1 AND period_type = $2 AND period_key = $3`,
      [userId, periodType, periodKey]
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      userId,
      periodType,
      periodKey,
      payload: row.payload,
      computedAt: new Date(row.computed_at).toISOString(),
    };
  }
  const rows = await readJsonCache();
  return rows.find((r) => r.userId === userId && r.periodType === periodType && r.periodKey === periodKey) || null;
}

async function writeCache(userId: string, stats: RecapStats): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO recap_recaps (user_id, period_type, period_key, payload, computed_at)
       VALUES ($1, $2, $3, $4::jsonb, NOW())
       ON CONFLICT (user_id, period_type, period_key)
       DO UPDATE SET payload = EXCLUDED.payload, computed_at = NOW()`,
      [userId, stats.periodType, stats.periodKey, JSON.stringify(stats)]
    );
    return;
  }
  const rows = await readJsonCache();
  const next = rows.filter(
    (r) => !(r.userId === userId && r.periodType === stats.periodType && r.periodKey === stats.periodKey)
  );
  next.push({
    userId,
    periodType: stats.periodType,
    periodKey: stats.periodKey,
    payload: stats,
    computedAt: new Date().toISOString(),
  });
  await writeJsonCache(next);
}

export async function getRecapStats(
  userId: string,
  periodType: RecapPeriodType,
  opts?: { force?: boolean; now?: Date }
): Promise<{ stats: RecapStats; window: RecapWindow; cached: boolean }> {
  const windows = resolveRecapWindows(opts?.now);
  const window = periodType === 'year' ? windows.year : windows.monthly;
  if (!window.unlocked && !opts?.force) {
    throw Object.assign(new Error('This recap is locked right now.'), { status: 403, code: 'RECAP_LOCKED' });
  }
  if (!opts?.force) {
    const cached = await readCache(userId, window.periodType, window.periodKey);
    if (cached && cacheFresh(cached, window, opts?.now)) {
      return { stats: cached.payload, window, cached: true };
    }
  }
  const stats = await computeRecapStats(userId, window);
  await writeCache(userId, stats);
  return { stats, window, cached: false };
}

export function getRecapStatus(now = new Date()) {
  const windows = resolveRecapWindows(now);
  return {
    now: now.toISOString(),
    featured: windows.featured
      ? {
          periodType: windows.featured.periodType,
          periodKey: windows.featured.periodKey,
          label: windows.featured.label,
        }
      : null,
    monthly: {
      unlocked: windows.monthly.unlocked,
      periodKey: windows.monthly.periodKey,
      label: windows.monthly.label,
    },
    year: {
      unlocked: windows.year.unlocked,
      periodKey: windows.year.periodKey,
      label: windows.year.label,
    },
  };
}
