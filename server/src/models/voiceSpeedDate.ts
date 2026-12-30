import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { runWithSystem } from '../db/context.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById, type User } from './user.js';
import { getInterestsForUser as getActivityInterests } from './activity.js';
import { getInterestsForUser as getDiscoverInterests, getMutualMatches, getUserPreference } from './discover.js';
import { ensureMatchConversation } from './chat.js';

export type RadioLabel = 'new' | 'trending' | 'niche';

export interface VoiceRadioCard {
  userId: string;
  displayName: string;
  label: RadioLabel;
  labelText: string;
  score: number;
  shared: string[];
  city: string | null;
  hasVoicePrompt: boolean;
}

export interface VoiceSpeedSession {
  id: string;
  userA: string;
  userB: string;
  status: 'live' | 'deciding' | 'matched' | 'ended';
  label: RadioLabel;
  startedAt: string;
  endsAt: string;
  clipA: string | null;
  clipB: string | null;
  likeA: boolean | null;
  likeB: boolean | null;
  revealed: boolean;
}

interface QueueRow {
  userId: string;
  joinedAt: string;
  skippedIds: string[];
}

interface Store {
  queue: QueueRow[];
  sessions: VoiceSpeedSession[];
}

const PATH = join(process.cwd(), 'server', 'data', 'voice-speed-date.json');
const SESSION_MS = 3 * 60 * 1000;

function pairIds(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function labelText(label: RadioLabel): string {
  if (label === 'trending') return 'Trending / Hot';
  if (label === 'niche') return 'Niche Match';
  return 'New';
}

async function readJson(): Promise<Store> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8')) as Partial<Store>;
    return {
      queue: Array.isArray(parsed.queue) ? parsed.queue : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return { queue: [], sessions: [] };
  }
}

async function writeJson(store: Store): Promise<void> {
  await writeJsonFile(PATH, store);
}

async function listSessions(): Promise<VoiceSpeedSession[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM voice_speed_sessions');
    return res.rows.map((row) => ({
      id: String(row.id),
      userA: String(row.user_a),
      userB: String(row.user_b),
      status: (['live', 'deciding', 'matched', 'ended'].includes(String(row.status)) ? row.status : 'ended') as VoiceSpeedSession['status'],
      label: (['new', 'trending', 'niche'].includes(String(row.label)) ? row.label : 'new') as RadioLabel,
      startedAt: new Date(row.started_at).toISOString(),
      endsAt: new Date(row.ends_at).toISOString(),
      clipA: row.clip_a ? String(row.clip_a) : null,
      clipB: row.clip_b ? String(row.clip_b) : null,
      likeA: row.like_a == null ? null : Boolean(row.like_a),
      likeB: row.like_b == null ? null : Boolean(row.like_b),
      revealed: Boolean(row.revealed),
    }));
  }
  return (await readJson()).sessions;
}

async function saveSession(session: VoiceSpeedSession): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO voice_speed_sessions (
         id, user_a, user_b, status, label, started_at, ends_at, clip_a, clip_b, like_a, like_b, revealed
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status, clip_a = EXCLUDED.clip_a, clip_b = EXCLUDED.clip_b,
         like_a = EXCLUDED.like_a, like_b = EXCLUDED.like_b, revealed = EXCLUDED.revealed, ends_at = EXCLUDED.ends_at`,
      [session.id, session.userA, session.userB, session.status, session.label, session.startedAt, session.endsAt, session.clipA, session.clipB, session.likeA, session.likeB, session.revealed]
    );
    return;
  }
  const store = await readJson();
  const idx = store.sessions.findIndex((row) => row.id === session.id);
  if (idx >= 0) store.sessions[idx] = session;
  else store.sessions.push(session);
  await writeJson(store);
}

async function listQueue(): Promise<QueueRow[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM voice_speed_queue');
    return res.rows.map((row) => ({
      userId: String(row.user_id),
      joinedAt: new Date(row.joined_at).toISOString(),
      skippedIds: Array.isArray(row.skipped_ids) ? row.skipped_ids.map(String) : [],
    }));
  }
  return (await readJson()).queue;
}

async function saveQueue(row: QueueRow): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO voice_speed_queue (user_id, joined_at, skipped_ids)
       VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET skipped_ids = EXCLUDED.skipped_ids`,
      [row.userId, row.joinedAt, JSON.stringify(row.skippedIds)]
    );
    return;
  }
  const store = await readJson();
  const idx = store.queue.findIndex((item) => item.userId === row.userId);
  if (idx >= 0) store.queue[idx] = row;
  else store.queue.push(row);
  await writeJson(store);
}

type RadioUser = Pick<User, 'id' | 'interests' | 'improvementCategories' | 'dateLookingFor' | 'createdAt' | 'city' | 'voicePrompt' | 'blockedUsers' | 'unmatchedUsers' | 'isPaused'>;

function tokens(user: RadioUser): string[] {
  return [...(user.interests || []), ...(user.improvementCategories || []), ...(user.dateLookingFor || [])]
    .map((item) => String(item).toLowerCase().trim())
    .filter(Boolean);
}

function isNewUser(user: RadioUser): boolean {
  const created = user.createdAt ? new Date(user.createdAt).getTime() : 0;
  return Boolean(created && Date.now() - created < 21 * 24 * 60 * 60 * 1000);
}

async function preferenceFits(viewer: RadioUser, candidate: RadioUser): Promise<boolean> {
  const mine = await getUserPreference(viewer.id);
  const theirs = await getUserPreference(candidate.id);
  if (!mine || !theirs) return true;
  const mineLooking = new Set(mine.lookingFor || []);
  const theirsLooking = new Set(theirs.lookingFor || []);
  if (!mineLooking.size || !theirsLooking.size) return true;
  return [...mineLooking].some((item) => theirsLooking.has(item));
}

export async function buildRadioQueue(userId: string): Promise<VoiceRadioCard[]> {
  return runWithSystem(async () => {
    const me = await getUserById(userId);
    if (!me) return [];
    const blocked = new Set([...(me.blockedUsers || []), ...(me.unmatchedUsers || [])].map(String));
    const skipped = new Set((await listQueue()).find((row) => row.userId === userId)?.skippedIds || []);
    const myTokens = new Set(tokens(me));
    const myActivity = await getActivityInterests(userId);
    const myDiscover = await getDiscoverInterests(userId);
    const liked = new Set(
      [...myActivity.sent, ...myActivity.received, ...myDiscover.sent, ...myDiscover.received]
        .filter((row) => row.status === 'accepted' || row.status === 'pending')
        .map((row) => (row.fromUserId === userId ? row.toUserId : row.fromUserId))
    );
    const matched = new Set(await getMutualMatches(userId));
    const users = await getAllUsers();
    const incomingCounts = new Map<string, number>();
    for (const other of users) {
      const activity = await getActivityInterests(other.id);
      const discover = await getDiscoverInterests(other.id);
      incomingCounts.set(other.id, activity.received.length + discover.received.length);
    }

    const cards: VoiceRadioCard[] = [];
    for (const candidate of users) {
      if (candidate.id === userId || blocked.has(candidate.id) || skipped.has(candidate.id) || candidate.isPaused) continue;
      if ((candidate.blockedUsers || []).map(String).includes(userId)) continue;
      if (!(await preferenceFits(me, candidate))) continue;
      const shared = tokens(candidate).filter((token) => myTokens.has(token));
      let score = 10;
      if (liked.has(candidate.id) || matched.has(candidate.id)) score += 24;
      if (shared.length) score += shared.length * 8;
      if (me.city && candidate.city && me.city.toLowerCase() === candidate.city.toLowerCase()) score += 10;
      if (candidate.voicePrompt?.url) score += 12;
      const hot = (incomingCounts.get(candidate.id) || 0) >= 3;
      const niche = shared.length >= 1;
      const label: RadioLabel = hot ? 'trending' : niche ? 'niche' : isNewUser(candidate) ? 'new' : liked.has(candidate.id) ? 'niche' : 'new';
      if (label === 'trending') score += 6;
      cards.push({
        userId: candidate.id,
        displayName: 'Mystery voice',
        label,
        labelText: labelText(label),
        score,
        shared: shared.slice(0, 4),
        city: candidate.city || null,
        hasVoicePrompt: Boolean(candidate.voicePrompt?.url),
      });
    }
    return cards.sort((a, b) => b.score - a.score).slice(0, 12);
  });
}

async function sessionFor(userId: string, statuses: VoiceSpeedSession['status'][]): Promise<VoiceSpeedSession | null> {
  const now = Date.now();
  const sessions = await runWithSystem(() => listSessions());
  const live = sessions.find((row) => (row.userA === userId || row.userB === userId) && statuses.includes(row.status));
  if (!live) return null;
  if (live.status === 'live' && new Date(live.endsAt).getTime() <= now) {
    live.status = live.clipA && live.clipB ? 'deciding' : 'ended';
    await runWithSystem(() => saveSession(live));
    return live.status === 'ended' ? null : live;
  }
  return live;
}

async function activeSessionFor(userId: string): Promise<VoiceSpeedSession | null> {
  return sessionFor(userId, ['live', 'deciding', 'matched']);
}

async function busySessionFor(userId: string): Promise<VoiceSpeedSession | null> {
  return sessionFor(userId, ['live', 'deciding']);
}

export async function joinVoiceRadio(userId: string): Promise<QueueRow> {
  const existing = (await runWithSystem(() => listQueue())).find((row) => row.userId === userId);
  const row: QueueRow = existing || { userId, joinedAt: new Date().toISOString(), skippedIds: [] };
  await runWithSystem(() => saveQueue(row));
  return row;
}

export async function startVoiceSession(userId: string, targetUserId?: string): Promise<VoiceSpeedSession> {
  await joinVoiceRadio(userId);
  const current = await activeSessionFor(userId);
  if (current) return current;
  const queue = await buildRadioQueue(userId);
  const preferred = targetUserId ? queue.filter((card) => card.userId === targetUserId) : [];
  const ordered = [...preferred, ...queue.filter((card) => card.userId !== targetUserId)];
  let pick: (typeof ordered)[number] | undefined;
  for (const card of ordered) {
    const busy = await busySessionFor(card.userId);
    if (!busy) {
      pick = card;
      break;
    }
    if (busy.userA === userId || busy.userB === userId) return busy;
  }
  if (!pick) throw new Error('No compatible voice dates in the radio queue yet.');
  const [userA, userB] = pairIds(userId, pick.userId);
  const now = new Date();
  const session: VoiceSpeedSession = {
    id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userA,
    userB,
    status: 'live',
    label: pick.label,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + SESSION_MS).toISOString(),
    clipA: null,
    clipB: null,
    likeA: null,
    likeB: null,
    revealed: false,
  };
  await runWithSystem(() => saveSession(session));
  return session;
}

export async function saveVoiceClip(userId: string, sessionId: string, clip: string): Promise<VoiceSpeedSession> {
  const session = (await runWithSystem(() => listSessions())).find((row) => row.id === sessionId);
  if (!session || (session.userA !== userId && session.userB !== userId)) throw new Error('Voice date not found.');
  if (session.status !== 'live' && session.status !== 'deciding') throw new Error('This voice date already ended.');
  const audio = String(clip || '');
  if (!audio.startsWith('data:audio/') && !audio.startsWith('data:video/webm')) {
    throw new Error('Record a short audio clip.');
  }
  if (audio.length > 2_000_000) throw new Error('That clip is too long.');
  if (session.userA === userId) session.clipA = audio;
  else session.clipB = audio;
  if (session.clipA && session.clipB) session.status = 'deciding';
  await runWithSystem(() => saveSession(session));
  return session;
}

export async function decideVoiceSession(userId: string, sessionId: string, like: boolean): Promise<VoiceSpeedSession> {
  const session = (await runWithSystem(() => listSessions())).find((row) => row.id === sessionId);
  if (!session || (session.userA !== userId && session.userB !== userId)) throw new Error('Voice date not found.');
  if (session.userA === userId) session.likeA = like;
  else session.likeB = like;
  if (session.likeA === true && session.likeB === true) {
    session.status = 'matched';
    session.revealed = true;
    await ensureMatchConversation(session.userA, session.userB, 'You both liked the voice date. Photos can unlock in chat.');
  } else if (session.likeA === false || session.likeB === false) {
    session.status = 'ended';
  } else {
    session.status = 'deciding';
  }
  await runWithSystem(() => saveSession(session));
  return session;
}

export async function skipVoiceSession(userId: string, sessionId?: string): Promise<void> {
  const queue = await joinVoiceRadio(userId);
  if (sessionId) {
    const session = (await runWithSystem(() => listSessions())).find((row) => row.id === sessionId);
    if (session && (session.userA === userId || session.userB === userId)) {
      session.status = 'ended';
      await runWithSystem(() => saveSession(session));
      const other = session.userA === userId ? session.userB : session.userA;
      if (!queue.skippedIds.includes(other)) queue.skippedIds.push(other);
    }
  }
  await runWithSystem(() => saveQueue(queue));
}

export async function revealVoiceSession(userId: string, sessionId: string): Promise<VoiceSpeedSession> {
  const session = (await runWithSystem(() => listSessions())).find((row) => row.id === sessionId);
  if (!session || (session.userA !== userId && session.userB !== userId)) throw new Error('Voice date not found.');
  if (session.status !== 'matched' && !(session.clipA && session.clipB)) {
    throw new Error('Finish the voice round before revealing photos.');
  }
  session.revealed = true;
  await runWithSystem(() => saveSession(session));
  return session;
}

export async function publicVoiceState(userId: string) {
  const queue = await buildRadioQueue(userId);
  const session = await activeSessionFor(userId);
  const history = (await runWithSystem(() => listSessions()))
    .filter((row) => (row.userA === userId || row.userB === userId) && (row.status === 'matched' || row.status === 'ended'))
    .slice(-6);
  let partner: { id: string; name: string; profilePicture: string | null } | null = null;
  let theirVoiceUrl: string | null = null;
  if (session) {
    const otherId = session.userA === userId ? session.userB : session.userA;
    const other = await getUserById(otherId);
    theirVoiceUrl = other?.voicePrompt?.url || null;
    partner = session.revealed && other
      ? { id: other.id, name: other.name, profilePicture: other.profilePicture }
      : { id: otherId, name: 'Mystery voice', profilePicture: null };
  }
  const mineClip = session ? (session.userA === userId ? session.clipA : session.clipB) : null;
  const theirClip = session ? (session.userA === userId ? session.clipB : session.clipA) : null;
  return {
    queue,
    session: session
      ? {
          ...session,
          myClip: mineClip,
          theirClip,
          myLike: session.userA === userId ? session.likeA : session.likeB,
          theirLike: session.userA === userId ? session.likeB : session.likeA,
          partner,
          theirVoiceUrl,
          labelText: labelText(session.label),
          msRemaining: Math.max(0, new Date(session.endsAt).getTime() - Date.now()),
        }
      : null,
    historyCount: history.length,
  };
}

export async function deleteVoiceSpeedForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    if (usePostgres()) {
      await query('DELETE FROM voice_speed_queue WHERE user_id = $1', [userId]);
      await query('DELETE FROM voice_speed_sessions WHERE user_a = $1 OR user_b = $1', [userId]);
      return;
    }
    const store = await readJson();
    store.queue = store.queue.filter((row) => row.userId !== userId);
    store.sessions = store.sessions.filter((row) => row.userA !== userId && row.userB !== userId);
    await writeJson(store);
  });
}
