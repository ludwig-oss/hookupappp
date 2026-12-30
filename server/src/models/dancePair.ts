import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById } from './user.js';
import { listNearbyScenePeople } from './liveScene.js';
import { getNearbyUsers } from './connections.js';
import { getRadarProfile } from '../features/social-suite/radarStore.js';
import { listGlowupChallenges } from '../features/social-suite/glowupStore.js';
import { DANCE_MOVES, isDanceGenre, movesForGenre } from '../data/danceCatalog.js';

export type DanceStage =
  | 'agree'
  | 'style'
  | 'moves'
  | 'dance_chat'
  | 'smoke'
  | 'talk'
  | 'breather'
  | 'followup'
  | 'done'
  | 'declined';

export interface DanceMessage {
  fromUserId: string;
  text: string;
  at: string;
}

export interface DancePair {
  id: string;
  userA: string;
  userB: string;
  music: string;
  reason: 'nearby-type' | 'potential' | 'nearby';
  aAgree: boolean | null;
  bAgree: boolean | null;
  aStyle: 'challenge' | 'together' | null;
  bStyle: 'challenge' | 'together' | null;
  aMoveId: string | null;
  bMoveId: string | null;
  messages: DanceMessage[];
  talkStartedAt: string | null;
  talkEndsAt: string | null;
  prompt: string;
  promptIndex: number;
  aFollowup: boolean | null;
  bFollowup: boolean | null;
  followupAt: string | null;
  stage: DanceStage;
  createdAt: string;
  updatedAt: string;
}

export interface DanceLock {
  userId: string;
  misses: number;
  lockedUntil: string | null;
  updatedAt: string;
}

export interface DanceCandidate {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  reason: DancePair['reason'];
  reasonLabel: string;
  distanceLabel: string;
}

const PAIRS_PATH = join(process.cwd(), 'server', 'data', 'dance-pairs.json');
const LOCKS_PATH = join(process.cwd(), 'server', 'data', 'dance-pair-locks.json');
const TALK_MS = 5 * 60 * 1000;
const LOCK_MS = 7 * 24 * 60 * 60 * 1000;
const MISS_LIMIT = 3;

const TALK_PROMPTS = [
  'What song always gets you moving, even on a tired night?',
  'If this dance turned into a walk after, where would you go?',
  'What is one small thing that made you smile this week?',
  'Are you more of a lead, a follow, or a freestyle person?',
  'What would a good night out look like for you after this?',
];

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function followupIso(): string {
  return new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString();
}

function isUserA(pair: DancePair, userId: string): boolean {
  return pair.userA === userId;
}

function otherId(pair: DancePair, userId: string): string {
  return pair.userA === userId ? pair.userB : pair.userA;
}

async function readPairs(): Promise<DancePair[]> {
  if (usePostgres()) {
    const res = await query<{ payload: DancePair }>('SELECT payload FROM dance_pairs ORDER BY updated_at DESC');
    return res.rows.map((row) => row.payload);
  }
  return readJson<DancePair>(PAIRS_PATH);
}

async function writePair(pair: DancePair): Promise<DancePair> {
  const next = { ...pair, updatedAt: nowIso() };
  if (usePostgres()) {
    await query(
      `INSERT INTO dance_pairs (id, user_a, user_b, payload, updated_at)
       VALUES ($1,$2,$3,$4::jsonb,NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [next.id, next.userA, next.userB, JSON.stringify(next)]
    );
    return next;
  }
  const rows = (await readJson<DancePair>(PAIRS_PATH)).filter((row) => row.id !== next.id);
  rows.push(next);
  await writeJsonFile(PAIRS_PATH, rows);
  return next;
}

async function readLocks(): Promise<DanceLock[]> {
  if (usePostgres()) {
    const res = await query<{ user_id: string; misses: number; locked_until: Date | string | null; updated_at: Date | string }>(
      'SELECT * FROM dance_pair_locks'
    );
    return res.rows.map((row) => ({
      userId: row.user_id,
      misses: Number(row.misses || 0),
      lockedUntil: row.locked_until ? new Date(row.locked_until).toISOString() : null,
      updatedAt: new Date(row.updated_at).toISOString(),
    }));
  }
  return readJson<DanceLock>(LOCKS_PATH);
}

async function writeLock(lock: DanceLock): Promise<DanceLock> {
  const next = { ...lock, updatedAt: nowIso() };
  if (usePostgres()) {
    await query(
      `INSERT INTO dance_pair_locks (user_id, misses, locked_until, updated_at)
       VALUES ($1,$2,$3,NOW())
       ON CONFLICT (user_id) DO UPDATE SET misses = EXCLUDED.misses, locked_until = EXCLUDED.locked_until, updated_at = NOW()`,
      [next.userId, next.misses, next.lockedUntil]
    );
    return next;
  }
  const rows = (await readJson<DanceLock>(LOCKS_PATH)).filter((row) => row.userId !== next.userId);
  rows.push(next);
  await writeJsonFile(LOCKS_PATH, rows);
  return next;
}

export async function getDanceLock(userId: string): Promise<DanceLock> {
  const lock = (await readLocks()).find((row) => row.userId === userId) || {
    userId,
    misses: 0,
    lockedUntil: null,
    updatedAt: nowIso(),
  };
  if (lock.lockedUntil && new Date(lock.lockedUntil).getTime() <= Date.now()) {
    return writeLock({ ...lock, misses: 0, lockedUntil: null });
  }
  return lock;
}

export function lockMessage(lock: DanceLock): string | null {
  if (!lock.lockedUntil || new Date(lock.lockedUntil).getTime() <= Date.now()) return null;
  return 'You skipped the follow-up three times. Dance pairing is locked for a week. You need to try and give the person you chose a chance.';
}

async function recordMiss(userId: string): Promise<DanceLock> {
  const lock = await getDanceLock(userId);
  const misses = lock.misses + 1;
  return writeLock({
    userId,
    misses,
    lockedUntil: misses >= MISS_LIMIT ? new Date(Date.now() + LOCK_MS).toISOString() : lock.lockedUntil,
    updatedAt: nowIso(),
  });
}

function radarTypeMatch(
  mine: Awaited<ReturnType<typeof getRadarProfile>>,
  theirs: Awaited<ReturnType<typeof getRadarProfile>>
): boolean {
  if (!mine.optedIn || !theirs.optedIn || mine.ghostMode || theirs.ghostMode) return false;
  if (mine.lookingForGender !== 'anyone' && theirs.gender && mine.lookingForGender !== theirs.gender) return false;
  if (theirs.lookingForGender !== 'anyone' && mine.gender && theirs.lookingForGender !== mine.gender) return false;
  if (mine.lookingHairColors.length && theirs.hairColor && !mine.lookingHairColors.includes(theirs.hairColor)) return false;
  if (mine.lookingBodyTypes.length && theirs.bodyType && !mine.lookingBodyTypes.includes(theirs.bodyType)) return false;
  if (mine.lookingHeightMin && theirs.heightCm && theirs.heightCm < mine.lookingHeightMin) return false;
  if (mine.lookingHeightMax && theirs.heightCm && theirs.heightCm > mine.lookingHeightMax) return false;
  return true;
}

export async function findDanceCandidate(userId: string, music: string): Promise<DanceCandidate | null> {
  const viewer = await getUserById(userId);
  if (!viewer) return null;
  const scenePeople = await listNearbyScenePeople(userId, 'nightlife');
  const nearby = viewer.location
    ? await getNearbyUsers(userId, viewer.location.lat, viewer.location.lon).catch(() => [])
    : [];
  const glowups = await listGlowupChallenges().catch(() => []);
  const myRadar = await getRadarProfile(userId).catch(() => null);
  const users = await getAllUsers();
  const byId = new Map(users.map((user) => [String(user.id), user]));
  const scored: Array<DanceCandidate & { score: number }> = [];

  const consider = async (id: string, distanceLabel: string, musicPref?: string | null) => {
    if (id === userId || scored.some((row) => row.id === id)) return;
    const other = byId.get(id);
    if (!other || other.isPaused) return;
    let score = 10;
    let reason: DancePair['reason'] = 'nearby';
    let reasonLabel = 'Nearby tonight';
    if (musicPref && musicPref.toLowerCase().includes(music.toLowerCase())) {
      score += 30;
      reason = 'nearby-type';
      reasonLabel = 'Nearby and close to your type';
    }
    if (viewer.gender && other.gender && viewer.gender !== other.gender) {
      score += 12;
      if (reason === 'nearby') {
        reason = 'nearby-type';
        reasonLabel = 'Nearby and close to your type';
      }
    }
    if (myRadar) {
      const theirRadar = await getRadarProfile(id).catch(() => null);
      if (theirRadar && radarTypeMatch(myRadar, theirRadar)) {
        score += 40;
        reason = 'nearby-type';
        reasonLabel = 'Nearby and close to your type';
      }
    }
    const potential = glowups.some(
      (row) =>
        (row.fromUserId === userId && row.toUserId === id) ||
        (row.fromUserId === id && row.toUserId === userId)
    );
    if (potential) {
      score += 50;
      reason = 'potential';
      reasonLabel = 'Someone with potential nearby';
    }
    scored.push({
      id,
      name: other.name,
      username: other.username,
      profilePicture: other.profilePicture,
      reason,
      reasonLabel,
      distanceLabel,
      score,
    });
  };

  for (const person of scenePeople) {
    await consider(String(person.id), person.distanceLabel, person.musicPref);
  }
  for (const person of nearby) {
    await consider(String(person.id), 'Nearby');
  }
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (!best) return null;
  const { score: _score, ...candidate } = best;
  return candidate;
}

function advance(pair: DancePair): DancePair {
  const next = { ...pair };
  if (next.stage === 'agree' && next.aAgree && next.bAgree) next.stage = 'style';
  if (next.stage === 'agree' && (next.aAgree === false || next.bAgree === false)) next.stage = 'declined';
  if (next.stage === 'style' && next.aStyle && next.bStyle) next.stage = 'moves';
  if (next.stage === 'moves' && next.aMoveId && next.bMoveId) next.stage = 'dance_chat';
  if (next.stage === 'talk' && next.talkEndsAt && new Date(next.talkEndsAt).getTime() <= Date.now()) {
    next.stage = 'breather';
    next.followupAt = followupIso();
  }
  if (next.stage === 'breather' && next.followupAt && new Date(next.followupAt).getTime() <= Date.now()) {
    next.stage = 'followup';
  }
  if (next.stage === 'followup' && next.aFollowup != null && next.bFollowup != null) {
    next.stage = 'done';
  }
  return next;
}

export async function getActiveDancePair(userId: string): Promise<DancePair | null> {
  const pairs = await readPairs();
  const mine = pairs
    .filter((pair) => pair.userA === userId || pair.userB === userId)
    .filter((pair) => pair.stage !== 'done' && pair.stage !== 'declined')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
  if (!mine) return null;
  const advanced = advance(mine);
  if (advanced.stage !== mine.stage || advanced.followupAt !== mine.followupAt) {
    return writePair(advanced);
  }
  return advanced;
}

export async function startDancePair(userId: string, music: string, partnerId?: string): Promise<DancePair> {
  if (!isDanceGenre(music)) throw new Error('Pick the music that is playing first.');
  const lock = await getDanceLock(userId);
  const locked = lockMessage(lock);
  if (locked) throw new Error(locked);
  const existing = await getActiveDancePair(userId);
  if (existing) return existing;
  const candidate = partnerId
    ? await getUserById(partnerId).then((user) =>
        user
          ? {
              id: String(user.id),
              name: user.name,
              username: user.username,
              profilePicture: user.profilePicture,
              reason: 'nearby' as const,
              reasonLabel: 'Nearby tonight',
              distanceLabel: 'Nearby',
            }
          : null
      )
    : await findDanceCandidate(userId, music);
  if (!candidate) throw new Error('No nearby person close to your type or with potential is free to pair yet.');
  const otherLock = await getDanceLock(candidate.id);
  if (lockMessage(otherLock)) throw new Error('That person is taking a week off from dance pairing.');
  const pair: DancePair = {
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    userA: userId,
    userB: candidate.id,
    music,
    reason: candidate.reason,
    aAgree: null,
    bAgree: null,
    aStyle: null,
    bStyle: null,
    aMoveId: null,
    bMoveId: null,
    messages: [],
    talkStartedAt: null,
    talkEndsAt: null,
    prompt: TALK_PROMPTS[0],
    promptIndex: 0,
    aFollowup: null,
    bFollowup: null,
    followupAt: null,
    stage: 'agree',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  return writePair(pair);
}

async function loadPairFor(userId: string, pairId: string): Promise<DancePair> {
  const pair = (await readPairs()).find((row) => row.id === pairId);
  if (!pair || (pair.userA !== userId && pair.userB !== userId)) throw new Error('Dance pair not found');
  return advance(pair);
}

export async function agreeDancePair(userId: string, pairId: string, yes: boolean): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'agree') return writePair(pair);
  if (isUserA(pair, userId)) pair.aAgree = yes;
  else pair.bAgree = yes;
  return writePair(advance(pair));
}

export async function chooseDanceStyle(userId: string, pairId: string, style: 'challenge' | 'together'): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'style') return writePair(pair);
  if (isUserA(pair, userId)) pair.aStyle = style;
  else pair.bStyle = style;
  return writePair(advance(pair));
}

export async function chooseDanceMove(userId: string, pairId: string, moveId: string): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'moves') return writePair(pair);
  if (!DANCE_MOVES.some((move) => move.id === moveId)) throw new Error('Pick a dance move from the list.');
  if (isUserA(pair, userId)) pair.aMoveId = moveId;
  else pair.bMoveId = moveId;
  const next = advance(pair);
  if (next.stage === 'dance_chat' && next.messages.length === 0) {
    const aMove = DANCE_MOVES.find((move) => move.id === next.aMoveId);
    const bMove = DANCE_MOVES.find((move) => move.id === next.bMoveId);
    next.messages.push({
      fromUserId: 'system',
      text: `Baby steps for ${aMove?.name || 'your move'}: ${(aMove?.steps || []).join(' ')} Then ${bMove?.name || 'their move'}: ${(bMove?.steps || []).join(' ')}`,
      at: nowIso(),
    });
  }
  return writePair(next);
}

export async function addDanceMessage(userId: string, pairId: string, text: string): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (!['dance_chat', 'talk'].includes(pair.stage)) throw new Error('Chat is not open yet.');
  const clean = text.trim().slice(0, 400);
  if (!clean) throw new Error('Write a short message.');
  pair.messages.push({ fromUserId: userId, text: clean, at: nowIso() });
  return writePair(pair);
}

export async function markDanceSmoke(userId: string, pairId: string): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'dance_chat' && pair.stage !== 'smoke') return writePair(pair);
  pair.stage = 'smoke';
  return writePair(pair);
}

export async function startDanceTalk(userId: string, pairId: string): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'smoke' && pair.stage !== 'talk') return writePair(pair);
  pair.stage = 'talk';
  pair.talkStartedAt = pair.talkStartedAt || nowIso();
  pair.talkEndsAt = pair.talkEndsAt || new Date(Date.now() + TALK_MS).toISOString();
  if (!pair.messages.some((msg) => msg.text.includes('what to talk about'))) {
    pair.messages.push({
      fromUserId: 'system',
      text: `You are in the chat. Here is what to talk about: ${pair.prompt}`,
      at: nowIso(),
    });
  }
  return writePair(pair);
}

export async function nextDancePrompt(userId: string, pairId: string): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'talk') return writePair(pair);
  pair.promptIndex = (pair.promptIndex + 1) % TALK_PROMPTS.length;
  pair.prompt = TALK_PROMPTS[pair.promptIndex];
  pair.messages.push({ fromUserId: 'system', text: `Next thing to talk about: ${pair.prompt}`, at: nowIso() });
  return writePair(pair);
}

export async function ejectDanceTalk(userId: string, pairId: string): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'talk') return writePair(pair);
  pair.stage = 'breather';
  pair.followupAt = followupIso();
  pair.messages.push({
    fromUserId: 'system',
    text: 'The round ended. You will reply later to see if you are a match. Take a breather.',
    at: nowIso(),
  });
  return writePair(pair);
}

export async function answerDanceFollowup(userId: string, pairId: string, continueTalking: boolean): Promise<DancePair> {
  const pair = await loadPairFor(userId, pairId);
  if (pair.stage !== 'followup' && pair.stage !== 'breather') return writePair(pair);
  if (pair.stage === 'breather') pair.stage = 'followup';
  if (isUserA(pair, userId)) pair.aFollowup = continueTalking;
  else pair.bFollowup = continueTalking;
  if (continueTalking) {
    const lock = await getDanceLock(userId);
    await writeLock({ ...lock, misses: 0 });
  }
  return writePair(advance(pair));
}

export async function missDanceFollowup(userId: string, pairId: string): Promise<{ pair: DancePair; lock: DanceLock }> {
  const pair = await loadPairFor(userId, pairId);
  const lock = await recordMiss(userId);
  if (isUserA(pair, userId) && pair.aFollowup == null) pair.aFollowup = false;
  if (!isUserA(pair, userId) && pair.bFollowup == null) pair.bFollowup = false;
  return { pair: await writePair(advance(pair)), lock };
}

export async function danceCatalogPayload(music?: string) {
  return {
    genres: (await import('../data/danceCatalog.js')).DANCE_GENRES,
    moves: music ? movesForGenre(music) : DANCE_MOVES,
    allMoves: DANCE_MOVES,
  };
}

export async function publicDancePair(pair: DancePair, userId: string) {
  const partnerId = otherId(pair, userId);
  const partner = await getUserById(partnerId);
  const mineIsA = isUserA(pair, userId);
  return {
    ...pair,
    partner: partner
      ? { id: partner.id, name: partner.name, username: partner.username, profilePicture: partner.profilePicture }
      : { id: partnerId, name: 'Your dance pair', username: '', profilePicture: null },
    myAgree: mineIsA ? pair.aAgree : pair.bAgree,
    theirAgree: mineIsA ? pair.bAgree : pair.aAgree,
    myStyle: mineIsA ? pair.aStyle : pair.bStyle,
    theirStyle: mineIsA ? pair.bStyle : pair.aStyle,
    myMoveId: mineIsA ? pair.aMoveId : pair.bMoveId,
    theirMoveId: mineIsA ? pair.bMoveId : pair.aMoveId,
    myFollowup: mineIsA ? pair.aFollowup : pair.bFollowup,
    theirFollowup: mineIsA ? pair.bFollowup : pair.aFollowup,
    talkMsLeft: pair.talkEndsAt ? Math.max(0, new Date(pair.talkEndsAt).getTime() - Date.now()) : 0,
    wingman: Boolean(pair.talkStartedAt && Date.now() - new Date(pair.talkStartedAt).getTime() < 60_000),
  };
}
