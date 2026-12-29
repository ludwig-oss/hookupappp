import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';

export type PulseSentiment = 'loving' | 'good' | 'needs_improvement';
export type FeedbackStatus = 'new' | 'planned' | 'shipped';

export interface FeatureFeedback {
  id: string;
  userId: string;
  sentiment: PulseSentiment;
  wishText: string;
  categoryTag: string | null;
  status: FeedbackStatus;
  flaggedUrgent: boolean;
  createdAt: string;
}

const PATH = join(process.cwd(), 'server', 'data', 'feature-feedback.json');

async function readJson(): Promise<FeatureFeedback[]> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRow(row: any): FeatureFeedback {
  return {
    id: String(row.id),
    userId: String(row.user_id || row.userId),
    sentiment: (row.sentiment || 'good') as PulseSentiment,
    wishText: String(row.wish_text || row.wishText || ''),
    categoryTag: row.category_tag || row.categoryTag || null,
    status: (row.status || 'new') as FeedbackStatus,
    flaggedUrgent: Boolean(row.flagged_urgent ?? row.flaggedUrgent),
    createdAt: new Date(row.created_at || row.createdAt).toISOString(),
  };
}

export async function createFeatureFeedback(input: {
  userId: string;
  sentiment: PulseSentiment;
  wishText: string;
  categoryTag?: string | null;
}): Promise<FeatureFeedback> {
  const row: FeatureFeedback = {
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    userId: input.userId,
    sentiment: input.sentiment,
    wishText: input.wishText.slice(0, 2000),
    categoryTag: input.categoryTag || null,
    status: 'new',
    flaggedUrgent: false,
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO feature_feedback (id, user_id, sentiment, wish_text, category_tag, status, flagged_urgent, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [row.id, row.userId, row.sentiment, row.wishText, row.categoryTag, row.status, row.flaggedUrgent, row.createdAt]
    );
    return row;
  }
  const rows = await readJson();
  rows.push(row);
  await writeJsonFile(PATH, rows);
  return row;
}

export async function listFeatureFeedback(filters?: { status?: string; tag?: string }): Promise<FeatureFeedback[]> {
  let rows: FeatureFeedback[];
  if (usePostgres()) {
    const res = await query('SELECT * FROM feature_feedback ORDER BY created_at DESC LIMIT 300');
    rows = res.rows.map(mapRow);
  } else {
    rows = (await readJson()).slice().reverse();
  }
  return rows.filter((row) => {
    if (filters?.status && row.status !== filters.status) return false;
    if (filters?.tag && row.categoryTag !== filters.tag) return false;
    return true;
  });
}

export async function updateFeatureFeedback(
  id: string,
  patch: { status?: FeedbackStatus; categoryTag?: string | null; flaggedUrgent?: boolean }
): Promise<FeatureFeedback | null> {
  if (usePostgres()) {
    const current = await query('SELECT * FROM feature_feedback WHERE id = $1', [id]);
    if (!current.rows[0]) return null;
    const next = {
      ...mapRow(current.rows[0]),
      status: patch.status || mapRow(current.rows[0]).status,
      categoryTag: patch.categoryTag === undefined ? mapRow(current.rows[0]).categoryTag : patch.categoryTag,
      flaggedUrgent: patch.flaggedUrgent ?? mapRow(current.rows[0]).flaggedUrgent,
    };
    await query(
      'UPDATE feature_feedback SET status = $2, category_tag = $3, flagged_urgent = $4 WHERE id = $1',
      [id, next.status, next.categoryTag, next.flaggedUrgent]
    );
    return next;
  }
  const rows = await readJson();
  const idx = rows.findIndex((row) => row.id === id);
  if (idx < 0) return null;
  rows[idx] = {
    ...rows[idx],
    status: patch.status || rows[idx].status,
    categoryTag: patch.categoryTag === undefined ? rows[idx].categoryTag : patch.categoryTag,
    flaggedUrgent: patch.flaggedUrgent ?? rows[idx].flaggedUrgent,
  };
  await writeJsonFile(PATH, rows);
  return rows[idx];
}
