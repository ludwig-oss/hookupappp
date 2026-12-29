import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getUserById } from './user.js';

export interface MissedVibe {
  userId: string;
  targetUserId: string;
  createdAt: string;
}

export interface ProfileReaction {
  id: string;
  fromUserId: string;
  toUserId: string;
  sticker: string;
  note: string | null;
  createdAt: string;
}

export interface DoubleDateLink {
  id: string;
  userA: string;
  userB: string;
  status: 'pending' | 'linked' | 'ended';
  createdAt: string;
}

const MISSED_PATH = join(process.cwd(), 'server', 'data', 'missed-vibes.json');
const REACT_PATH = join(process.cwd(), 'server', 'data', 'profile-reactions.json');
const DOUBLE_PATH = join(process.cwd(), 'server', 'data', 'double-date-links.json');
const DAY_MS = 24 * 60 * 60 * 1000;
export const REACTION_STICKERS = ['Same music taste!', 'Elite coffee spot', '10/10 energy'] as const;

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function recordMissedVibe(userId: string, targetUserId: string): Promise<void> {
  if (!userId || !targetUserId || userId === targetUserId) return;
  const createdAt = new Date().toISOString();
  if (usePostgres()) {
    await query(
      `INSERT INTO missed_vibes (user_id, target_user_id, created_at) VALUES ($1,$2,$3)
       ON CONFLICT (user_id, target_user_id) DO UPDATE SET created_at = EXCLUDED.created_at`,
      [userId, targetUserId, createdAt]
    );
    return;
  }
  const rows = (await readJson<MissedVibe>(MISSED_PATH)).filter(
    (row) => !(row.userId === userId && row.targetUserId === targetUserId)
  );
  rows.push({ userId, targetUserId, createdAt });
  await writeJsonFile(MISSED_PATH, rows);
}

export async function listMissedVibes(userId: string) {
  const cutoff = Date.now() - DAY_MS;
  let rows: MissedVibe[] = [];
  if (usePostgres()) {
    const res = await query(
      `SELECT user_id, target_user_id, created_at FROM missed_vibes
       WHERE user_id = $1 AND created_at > NOW() - INTERVAL '24 hours'
       ORDER BY created_at DESC LIMIT 5`,
      [userId]
    );
    rows = res.rows.map((row: any) => ({
      userId: String(row.user_id),
      targetUserId: String(row.target_user_id),
      createdAt: new Date(row.created_at).toISOString(),
    }));
  } else {
    rows = (await readJson<MissedVibe>(MISSED_PATH))
      .filter((row) => row.userId === userId && new Date(row.createdAt).getTime() > cutoff)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);
  }
  const people = [];
  for (const row of rows) {
    const user = await getUserById(row.targetUserId);
    if (!user || user.isPaused) continue;
    people.push({
      id: user.id,
      name: user.name,
      username: user.username,
      profilePicture: user.profilePicture,
      missedAt: row.createdAt,
    });
  }
  return people;
}

export async function addProfileReaction(input: {
  fromUserId: string;
  toUserId: string;
  sticker: string;
  note?: string | null;
}): Promise<ProfileReaction> {
  const sticker = REACTION_STICKERS.includes(input.sticker as typeof REACTION_STICKERS[number])
    ? input.sticker
    : REACTION_STICKERS[2];
  const row: ProfileReaction = {
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    fromUserId: input.fromUserId,
    toUserId: input.toUserId,
    sticker,
    note: input.note || null,
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO profile_reactions (id, from_user_id, to_user_id, sticker, note, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [row.id, row.fromUserId, row.toUserId, row.sticker, row.note, row.createdAt]
    );
    return row;
  }
  const rows = await readJson<ProfileReaction>(REACT_PATH);
  rows.push(row);
  await writeJsonFile(REACT_PATH, rows);
  return row;
}

export async function listProfileReactions(toUserId: string): Promise<ProfileReaction[]> {
  if (usePostgres()) {
    const res = await query(
      'SELECT * FROM profile_reactions WHERE to_user_id = $1 ORDER BY created_at DESC LIMIT 30',
      [toUserId]
    );
    return res.rows.map((row: any) => ({
      id: String(row.id),
      fromUserId: String(row.from_user_id),
      toUserId: String(row.to_user_id),
      sticker: String(row.sticker),
      note: row.note || null,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return (await readJson<ProfileReaction>(REACT_PATH))
    .filter((row) => row.toUserId === toUserId)
    .reverse()
    .slice(0, 30);
}

export async function requestDoubleDate(userA: string, userB: string): Promise<DoubleDateLink> {
  const row: DoubleDateLink = {
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    userA,
    userB,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO double_date_links (id, user_a, user_b, status, created_at) VALUES ($1,$2,$3,$4,$5)`,
      [row.id, row.userA, row.userB, row.status, row.createdAt]
    );
    return row;
  }
  const rows = await readJson<DoubleDateLink>(DOUBLE_PATH);
  rows.push(row);
  await writeJsonFile(DOUBLE_PATH, rows);
  return row;
}

export async function respondDoubleDate(id: string, userId: string, accept: boolean): Promise<DoubleDateLink | null> {
  const rows = usePostgres()
    ? (await query('SELECT * FROM double_date_links WHERE id = $1', [id])).rows.map((row: any) => ({
        id: String(row.id),
        userA: String(row.user_a),
        userB: String(row.user_b),
        status: row.status,
        createdAt: new Date(row.created_at).toISOString(),
      }))
    : await readJson<DoubleDateLink>(DOUBLE_PATH);
  const current = rows.find((row) => row.id === id);
  if (!current || current.userB !== userId) return null;
  const next = { ...current, status: accept ? 'linked' as const : 'ended' as const };
  if (usePostgres()) {
    await query('UPDATE double_date_links SET status = $2 WHERE id = $1', [id, next.status]);
    return next;
  }
  const all = await readJson<DoubleDateLink>(DOUBLE_PATH);
  const idx = all.findIndex((row) => row.id === id);
  if (idx >= 0) all[idx] = next;
  await writeJsonFile(DOUBLE_PATH, all);
  return next;
}

export async function listDoubleDateLinks(userId: string): Promise<DoubleDateLink[]> {
  if (usePostgres()) {
    const res = await query(
      `SELECT * FROM double_date_links WHERE (user_a = $1 OR user_b = $1) AND status <> 'ended' ORDER BY created_at DESC`,
      [userId]
    );
    return res.rows.map((row: any) => ({
      id: String(row.id),
      userA: String(row.user_a),
      userB: String(row.user_b),
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return (await readJson<DoubleDateLink>(DOUBLE_PATH)).filter(
    (row) => (row.userA === userId || row.userB === userId) && row.status !== 'ended'
  );
}
