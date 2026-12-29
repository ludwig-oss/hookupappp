import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';

export type ChallengeKind = 'dance' | 'dj_duel' | 'coffee_break';

export interface SceneChallenge {
  id: string;
  fromUserId: string;
  toUserId: string | null;
  kind: ChallengeKind;
  prompt: string;
  status: 'open' | 'accepted' | 'completed' | 'declined';
  payload: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

const PATH = join(process.cwd(), 'server', 'data', 'scene-challenges.json');

async function readJson(): Promise<SceneChallenge[]> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRow(row: any): SceneChallenge {
  return {
    id: String(row.id),
    fromUserId: String(row.from_user_id || row.fromUserId),
    toUserId: row.to_user_id || row.toUserId || null,
    kind: row.kind,
    prompt: String(row.prompt || ''),
    status: row.status,
    payload: row.payload && typeof row.payload === 'object' ? row.payload : {},
    createdAt: new Date(row.created_at || row.createdAt).toISOString(),
    expiresAt: new Date(row.expires_at || row.expiresAt).toISOString(),
  };
}

export async function createChallenge(input: {
  fromUserId: string;
  toUserId?: string | null;
  kind: ChallengeKind;
  prompt: string;
  payload?: Record<string, unknown>;
}): Promise<SceneChallenge> {
  const row: SceneChallenge = {
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    fromUserId: input.fromUserId,
    toUserId: input.toUserId || null,
    kind: input.kind,
    prompt: input.prompt.slice(0, 240),
    status: 'open',
    payload: input.payload || {},
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO scene_challenges (id, from_user_id, to_user_id, kind, prompt, status, payload, created_at, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [row.id, row.fromUserId, row.toUserId, row.kind, row.prompt, row.status, JSON.stringify(row.payload), row.createdAt, row.expiresAt]
    );
    return row;
  }
  const rows = await readJson();
  rows.push(row);
  await writeJsonFile(PATH, rows);
  return row;
}

export async function listChallengesFor(userId: string): Promise<SceneChallenge[]> {
  const now = Date.now();
  if (usePostgres()) {
    const res = await query(
      `SELECT * FROM scene_challenges
       WHERE expires_at > NOW() AND (from_user_id = $1 OR to_user_id = $1 OR to_user_id IS NULL)
       ORDER BY created_at DESC LIMIT 40`,
      [userId]
    );
    return res.rows.map(mapRow);
  }
  return (await readJson())
    .filter((row) => new Date(row.expiresAt).getTime() > now)
    .filter((row) => row.fromUserId === userId || row.toUserId === userId || !row.toUserId)
    .reverse()
    .slice(0, 40);
}

export async function updateChallenge(
  id: string,
  userId: string,
  status: SceneChallenge['status']
): Promise<SceneChallenge | null> {
  const rows = usePostgres()
    ? (await query('SELECT * FROM scene_challenges WHERE id = $1', [id])).rows.map(mapRow)
    : await readJson();
  const current = rows.find((row) => row.id === id);
  if (!current) return null;
  if (current.fromUserId !== userId && current.toUserId && current.toUserId !== userId) return null;
  const next = { ...current, status, toUserId: current.toUserId || userId };
  if (usePostgres()) {
    await query('UPDATE scene_challenges SET status = $2, to_user_id = $3 WHERE id = $1', [id, next.status, next.toUserId]);
    return next;
  }
  const all = await readJson();
  const idx = all.findIndex((row) => row.id === id);
  if (idx >= 0) all[idx] = next;
  await writeJsonFile(PATH, all);
  return next;
}
