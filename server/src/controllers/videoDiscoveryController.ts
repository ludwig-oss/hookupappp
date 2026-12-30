import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import {
  addVideoComment,
  clearReelMatch,
  createDailyReel,
  createVideoPost,
  decideVideo,
  getDailyReels,
  getVideoFeed,
  getVideoPost,
  interactReelMatch,
  markVideoWatched,
} from '../models/videoDiscovery.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function fail(res: Response, err: unknown, fallback: string) {
  res.status(400).json({ error: err instanceof Error ? err.message : fallback });
}

export async function getFeed(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await getVideoFeed(userId, typeof req.query.mode === 'string' ? req.query.mode : undefined));
  } catch (err) {
    fail(res, err, 'Could not load video feed');
  }
}

export async function getPost(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await getVideoPost(userId, String(req.params.id || '')));
  } catch (err) {
    fail(res, err, 'Could not open video');
  }
}

export async function postVideo(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await createVideoPost(userId, req.body || {}));
  } catch (err) {
    fail(res, err, 'Could not post video');
  }
}

export async function postComment(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await addVideoComment(userId, String(req.params.id || ''), String(req.body?.content || ''), req.body?.replyToId || null));
  } catch (err) {
    fail(res, err, 'Could not comment');
  }
}

export async function postWatch(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await markVideoWatched(userId, String(req.params.id || '')));
  } catch (err) {
    fail(res, err, 'Could not mark watched');
  }
}

export async function postDecide(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const action = req.body?.action === 'chat' ? 'chat' : 'reject';
    res.json(await decideVideo(userId, String(req.params.id || ''), action));
  } catch (err) {
    fail(res, err, 'Could not save decision');
  }
}

export async function getReels(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await getDailyReels(userId));
  } catch (err) {
    fail(res, err, 'Could not load daily reels');
  }
}

export async function postReel(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await createDailyReel(userId, req.body || {}));
  } catch (err) {
    fail(res, err, 'Could not post reel');
  }
}

export async function postReelInteract(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await interactReelMatch(userId, String(req.params.otherUserId || '')));
  } catch (err) {
    fail(res, err, 'Could not open match');
  }
}

export async function postReelClear(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await clearReelMatch(userId, String(req.params.otherUserId || '')));
  } catch (err) {
    fail(res, err, 'Could not clear match');
  }
}
