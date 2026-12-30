import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { runWithSystem } from '../db/context.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getConversation } from './chat.js';

export interface EmojiChallenge {
  id: string;
  userA: string;
  userB: string;
  status: 'active' | 'ended';
  remaining: number;
  startedAt: string;
  endsAt: string | null;
  reason: 'new_match' | 'periodic';
}

export interface EmojiChallengePublic {
  active: boolean;
  remaining: number;
  endsAt: string | null;
  reason: 'new_match' | 'periodic' | null;
  banner: string | null;
}

const PATH = join(process.cwd(), 'server', 'data', 'emoji-challenges.json');
const FIRST_ROUND = 6;
const PERIODIC_ROUND = 4;
const ROUND_MS = 30 * 60 * 1000;

function pairIds(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function isEmojiOnlyMessage(content: string): boolean {
  const raw = String(content || '').trim();
  if (!raw || raw.startsWith('data:') || raw.startsWith('{')) return false;
  const stripped = raw.replace(/\s/g, '');
  if (!stripped || /[A-Za-z0-9]/.test(stripped)) return false;
  return /\p{Extended_Pictographic}/u.test(stripped);
}

async function readJson(): Promise<EmojiChallenge[]> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function listAll(): Promise<EmojiChallenge[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM emoji_chat_challenges');
    return res.rows.map((row) => ({
      id: String(row.id),
      userA: String(row.user_a),
      userB: String(row.user_b),
      status: row.status === 'ended' ? 'ended' : 'active',
      remaining: Number(row.remaining || 0),
      startedAt: new Date(row.started_at).toISOString(),
      endsAt: row.ends_at ? new Date(row.ends_at).toISOString() : null,
      reason: row.reason === 'periodic' ? 'periodic' : 'new_match',
    }));
  }
  return readJson();
}

async function save(row: EmojiChallenge): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO emoji_chat_challenges (id, user_a, user_b, status, remaining, started_at, ends_at, reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (user_a, user_b) DO UPDATE SET
         status = EXCLUDED.status, remaining = EXCLUDED.remaining, ends_at = EXCLUDED.ends_at, reason = EXCLUDED.reason, started_at = EXCLUDED.started_at`,
      [row.id, row.userA, row.userB, row.status, row.remaining, row.startedAt, row.endsAt, row.reason]
    );
    return;
  }
  const list = await readJson();
  const idx = list.findIndex((item) => item.userA === row.userA && item.userB === row.userB);
  if (idx >= 0) list[idx] = row;
  else list.push(row);
  await writeJsonFile(PATH, list);
}

async function findPair(userId: string, otherId: string): Promise<EmojiChallenge | null> {
  const [userA, userB] = pairIds(userId, otherId);
  return (await runWithSystem(() => listAll())).find((row) => row.userA === userA && row.userB === userB) || null;
}

function expireIfNeeded(row: EmojiChallenge): EmojiChallenge {
  if (row.status !== 'active') return row;
  if (row.remaining <= 0 || (row.endsAt && new Date(row.endsAt).getTime() <= Date.now())) {
    return { ...row, status: 'ended', remaining: 0 };
  }
  return row;
}

export function publicChallenge(row: EmojiChallenge | null): EmojiChallengePublic {
  const live = row ? expireIfNeeded(row) : null;
  if (!live || live.status !== 'active') {
    return { active: false, remaining: 0, endsAt: null, reason: null, banner: null };
  }
  return {
    active: true,
    remaining: live.remaining,
    endsAt: live.endsAt,
    reason: live.reason,
    banner: `Emoji-Only Challenge: you can only communicate with emojis this round. ${live.remaining} message${live.remaining === 1 ? '' : 's'} left, then normal text unlocks.`,
  };
}

export async function startEmojiChallenge(
  userId: string,
  otherId: string,
  reason: 'new_match' | 'periodic' = 'new_match'
): Promise<EmojiChallenge> {
  const [userA, userB] = pairIds(userId, otherId);
  const existing = await findPair(userId, otherId);
  if (existing && expireIfNeeded(existing).status === 'active') return expireIfNeeded(existing);
  const now = new Date();
  const row: EmojiChallenge = {
    id: existing?.id || `emoji-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userA,
    userB,
    status: 'active',
    remaining: reason === 'new_match' ? FIRST_ROUND : PERIODIC_ROUND,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + ROUND_MS).toISOString(),
    reason,
  };
  await runWithSystem(() => save(row));
  return row;
}

export async function getEmojiChallenge(userId: string, otherId: string): Promise<EmojiChallengePublic> {
  let row = await findPair(userId, otherId);
  if (row) {
    const next = expireIfNeeded(row);
    if (next.status !== row.status) await runWithSystem(() => save(next));
    row = next;
  } else {
    const messages = await getConversation(userId, otherId);
    const human = messages.filter((msg) => msg.kind !== 'system').length;
    const seededMatch = messages.some((msg) => msg.kind === 'system');
    if (seededMatch && human < FIRST_ROUND) {
      const started = await startEmojiChallenge(userId, otherId, 'new_match');
      const next = { ...started, remaining: Math.max(1, FIRST_ROUND - human) };
      row = next;
      await runWithSystem(() => save(next));
    }
  }
  return publicChallenge(row);
}

export async function assertEmojiChallengeAllows(userId: string, otherId: string, content: string, kind?: string): Promise<void> {
  if (kind === 'system') return;
  const status = await getEmojiChallenge(userId, otherId);
  if (!status.active) return;
  if (!isEmojiOnlyMessage(content)) {
    throw new Error('Emoji-Only Challenge is on. Send emojis only until this round ends.');
  }
}

export async function noteEmojiChallengeMessage(userId: string, otherId: string, content: string, kind?: string): Promise<EmojiChallengePublic> {
  if (kind === 'system') return getEmojiChallenge(userId, otherId);
  const row = await findPair(userId, otherId);
  if (!row) {
    await maybeStartPeriodicChallenge(userId, otherId);
    return getEmojiChallenge(userId, otherId);
  }
  const live = expireIfNeeded(row);
  if (live.status !== 'active') {
    await runWithSystem(() => save(live));
    await maybeStartPeriodicChallenge(userId, otherId);
    return getEmojiChallenge(userId, otherId);
  }
  if (!isEmojiOnlyMessage(content)) return publicChallenge(live);
  const next = { ...live, remaining: live.remaining - 1 };
  const ended = expireIfNeeded(next);
  await runWithSystem(() => save(ended));
  if (ended.status === 'ended') await maybeStartPeriodicChallenge(userId, otherId);
  return publicChallenge(ended.status === 'active' ? ended : await findPair(userId, otherId));
}

async function maybeStartPeriodicChallenge(userId: string, otherId: string): Promise<void> {
  const messages = await getConversation(userId, otherId);
  const human = messages.filter((msg) => msg.kind !== 'system').length;
  if (human < FIRST_ROUND + 2) return;
  if (human % 8 !== 0) return;
  const seed = `${pairIds(userId, otherId).join(':')}:${human}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  if (Math.abs(hash) % 100 >= 40) return;
  await startEmojiChallenge(userId, otherId, 'periodic');
}

export async function listEmojiChallengesForUser(userId: string): Promise<Array<EmojiChallengePublic & { otherUserId: string }>> {
  const rows = (await runWithSystem(() => listAll()))
    .map(expireIfNeeded)
    .filter((row) => row.status === 'active' && (row.userA === userId || row.userB === userId));
  return rows.map((row) => ({
    ...publicChallenge(row),
    otherUserId: row.userA === userId ? row.userB : row.userA,
  }));
}

export async function deleteEmojiChallengesForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    if (usePostgres()) {
      await query('DELETE FROM emoji_chat_challenges WHERE user_a = $1 OR user_b = $1', [userId]);
      return;
    }
    const next = (await readJson()).filter((row) => row.userA !== userId && row.userB !== userId);
    await writeJsonFile(PATH, next);
  });
}
