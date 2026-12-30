import { access, readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../../db/index.js';
import { writeJsonFile } from '../../utils/writeJsonFile.js';

export type GlowupStatus = 'pending' | 'accepted' | 'declined' | 'dating' | 'verdict' | 'matched' | 'passed';
export type GlowupVote = 'match' | 'pass';

export interface GlowupChallenge {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: GlowupStatus;
  fromSuggestions: string[];
  toSuggestions: string[];
  fromVote: GlowupVote | null;
  toVote: GlowupVote | null;
  makeoverGuide: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityPlan {
  id: string;
  userId: string;
  ideaId: string;
  title: string;
  category: string;
  budget: string;
  createdAt: string;
}

const GLOW_PATHS = [
  join(process.cwd(), 'data', 'glowup-challenges.json'),
  join(process.cwd(), 'server', 'data', 'glowup-challenges.json'),
];
const PLAN_PATHS = [
  join(process.cwd(), 'data', 'activity-plans.json'),
  join(process.cwd(), 'server', 'data', 'activity-plans.json'),
];

function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function asVote(value: unknown): GlowupVote | null {
  return value === 'match' || value === 'pass' ? value : null;
}

function asStatus(value: unknown): GlowupStatus {
  const raw = String(value || '');
  if (['pending', 'accepted', 'declined', 'dating', 'verdict', 'matched', 'passed'].includes(raw)) {
    return raw as GlowupStatus;
  }
  return 'pending';
}

function toIso(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value || Date.now()));
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function fromGlowRow(row: Record<string, unknown>): GlowupChallenge {
  return {
    id: String(row.id || ''),
    fromUserId: String(row.from_user_id ?? row.fromUserId ?? ''),
    toUserId: String(row.to_user_id ?? row.toUserId ?? ''),
    status: asStatus(row.status),
    fromSuggestions: asList(row.from_suggestions ?? row.fromSuggestions),
    toSuggestions: asList(row.to_suggestions ?? row.toSuggestions),
    fromVote: asVote(row.from_vote ?? row.fromVote),
    toVote: asVote(row.to_vote ?? row.toVote),
    makeoverGuide: row.makeover_guide || row.makeoverGuide ? String(row.makeover_guide ?? row.makeoverGuide) : null,
    createdAt: toIso(row.created_at ?? row.createdAt),
    updatedAt: toIso(row.updated_at ?? row.updatedAt),
  };
}

function fromPlanRow(row: Record<string, unknown>): ActivityPlan {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id ?? row.userId ?? ''),
    ideaId: String(row.idea_id ?? row.ideaId ?? ''),
    title: String(row.title || ''),
    category: String(row.category || ''),
    budget: String(row.budget || ''),
    createdAt: toIso(row.created_at ?? row.createdAt),
  };
}

async function resolvePath(candidates: string[]): Promise<string> {
  for (const path of candidates) {
    try {
      await access(path);
      return path;
    } catch {
      /* next */
    }
  }
  const cwd = process.cwd().replace(/\\/g, '/');
  return cwd.endsWith('/server') ? candidates[0] : candidates[1];
}

async function readJson<T>(candidates: string[], key: string, map: (row: Record<string, unknown>) => T): Promise<T[]> {
  try {
    const parsed = JSON.parse(await readFile(await resolvePath(candidates), 'utf8')) as Record<string, unknown>;
    const rows = parsed[key];
    return Array.isArray(rows) ? rows.map((row) => map(row as Record<string, unknown>)) : [];
  } catch {
    return [];
  }
}

export async function listGlowupChallenges(): Promise<GlowupChallenge[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM glowup_challenges ORDER BY updated_at DESC');
    return res.rows.map((row) => fromGlowRow(row as Record<string, unknown>));
  }
  return readJson(GLOW_PATHS, 'challenges', fromGlowRow);
}

export async function saveGlowupChallenge(challenge: GlowupChallenge): Promise<GlowupChallenge> {
  const next = { ...challenge, updatedAt: new Date().toISOString() };
  if (usePostgres()) {
    await query(
      `INSERT INTO glowup_challenges (
        id, from_user_id, to_user_id, status, from_suggestions, to_suggestions,
        from_vote, to_vote, makeover_guide, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8,$9,$10,NOW())
      ON CONFLICT (id) DO UPDATE SET
        status = EXCLUDED.status,
        from_suggestions = EXCLUDED.from_suggestions,
        to_suggestions = EXCLUDED.to_suggestions,
        from_vote = EXCLUDED.from_vote,
        to_vote = EXCLUDED.to_vote,
        makeover_guide = EXCLUDED.makeover_guide,
        updated_at = NOW()`,
      [
        next.id,
        next.fromUserId,
        next.toUserId,
        next.status,
        JSON.stringify(next.fromSuggestions),
        JSON.stringify(next.toSuggestions),
        next.fromVote,
        next.toVote,
        next.makeoverGuide,
        next.createdAt,
      ]
    );
    return next;
  }
  const rows = await listGlowupChallenges();
  const index = rows.findIndex((row) => row.id === next.id);
  if (index >= 0) rows[index] = next;
  else rows.unshift(next);
  await writeJsonFile(await resolvePath(GLOW_PATHS), { challenges: rows });
  return next;
}

export async function listActivityPlans(userId: string): Promise<ActivityPlan[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM activity_plans WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return res.rows.map((row) => fromPlanRow(row as Record<string, unknown>));
  }
  return (await readJson(PLAN_PATHS, 'plans', fromPlanRow)).filter((row) => row.userId === userId);
}

export async function saveActivityPlan(plan: ActivityPlan): Promise<ActivityPlan> {
  if (usePostgres()) {
    await query(
      `INSERT INTO activity_plans (id, user_id, idea_id, title, category, budget, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO NOTHING`,
      [plan.id, plan.userId, plan.ideaId, plan.title, plan.category, plan.budget, plan.createdAt]
    );
    return plan;
  }
  const rows = await readJson(PLAN_PATHS, 'plans', fromPlanRow);
  if (!rows.some((row) => row.userId === plan.userId && row.ideaId === plan.ideaId)) rows.unshift(plan);
  await writeJsonFile(await resolvePath(PLAN_PATHS), { plans: rows });
  return plan;
}

export async function deleteGlowupForUser(userId: string): Promise<void> {
  if (usePostgres()) {
    await query('DELETE FROM glowup_challenges WHERE from_user_id = $1 OR to_user_id = $1', [userId]);
    await query('DELETE FROM activity_plans WHERE user_id = $1', [userId]);
    return;
  }
  const challenges = (await listGlowupChallenges()).filter((row) => row.fromUserId !== userId && row.toUserId !== userId);
  await writeJsonFile(await resolvePath(GLOW_PATHS), { challenges });
  const plans = (await readJson(PLAN_PATHS, 'plans', fromPlanRow)).filter((row) => row.userId !== userId);
  await writeJsonFile(await resolvePath(PLAN_PATHS), { plans });
}
