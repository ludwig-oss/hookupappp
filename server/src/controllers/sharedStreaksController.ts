import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import {
  acceptStreak,
  dashboardFor,
  decideCommunityActivity,
  declineStreak,
  freezeSharedStreak,
  listPendingCommunity,
  playState,
  recommendCommunity,
  requestStreak,
  submitSession,
  suggestActivity,
  type StreakKind,
} from '../models/sharedStreaks.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function fail(res: Response, err: unknown, fallback: string) {
  const message = err instanceof Error ? err.message : fallback;
  res.status(400).json({ error: message });
}

export async function getDashboard(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await dashboardFor(userId));
  } catch (err) {
    fail(res, err, 'Could not load streaks');
  }
}

export async function postRequestStreak(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const kind: StreakKind = req.body?.kind === 'couple' ? 'couple' : 'friend';
    const streak = await requestStreak(userId, String(req.body?.otherUserId || ''), kind);
    res.json({ streak });
  } catch (err) {
    fail(res, err, 'Could not start streak');
  }
}

export async function postAcceptStreak(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json({ streak: await acceptStreak(userId, String(req.params.id || '')) });
  } catch (err) {
    fail(res, err, 'Could not accept streak');
  }
}

export async function postDeclineStreak(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await declineStreak(userId, String(req.params.id || ''));
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, 'Could not decline streak');
  }
}

export async function getPlay(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const activityId = req.query.activityId ? String(req.query.activityId) : undefined;
    res.json(await playState(userId, String(req.params.id || ''), activityId));
  } catch (err) {
    fail(res, err, 'Could not open activity');
  }
}

export async function postPlay(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await submitSession(userId, String(req.params.id || ''), req.body || {}));
  } catch (err) {
    fail(res, err, 'Could not save activity');
  }
}

export async function postFreeze(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json({ streak: await freezeSharedStreak(userId, String(req.params.id || '')) });
  } catch (err) {
    fail(res, err, 'Could not freeze streak');
  }
}

export async function postSuggest(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json({ activity: await suggestActivity(userId, req.body || {}) });
  } catch (err) {
    fail(res, err, 'Could not submit activity');
  }
}

export async function getRecommend(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const kind = req.query.kind === 'couple' || req.query.kind === 'friend' ? req.query.kind : undefined;
    res.json({ activities: await recommendCommunity(userId, kind) });
  } catch (err) {
    fail(res, err, 'Could not load recommendations');
  }
}

export async function getPendingAdmin(_req: Request, res: Response) {
  res.json({ activities: await listPendingCommunity() });
}

export async function postDecideAdmin(req: Request, res: Response) {
  try {
    const status = req.body?.status === 'rejected' ? 'rejected' : 'approved';
    res.json({ activity: await decideCommunityActivity(String(req.params.id || ''), status) });
  } catch (err) {
    fail(res, err, 'Could not review activity');
  }
}
