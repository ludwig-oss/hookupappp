import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import {
  decideVoiceSession,
  joinVoiceRadio,
  publicVoiceState,
  revealVoiceSession,
  saveVoiceClip,
  skipVoiceSession,
  startVoiceSession,
} from '../models/voiceSpeedDate.js';
import { listEmojiChallengesForUser } from '../models/emojiChallenge.js';
import { getUserById } from '../models/user.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function fail(res: Response, err: unknown, fallback: string) {
  res.status(400).json({ error: err instanceof Error ? err.message : fallback });
}

export async function getVoiceRadio(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await joinVoiceRadio(userId);
    res.json(await publicVoiceState(userId));
  } catch (err) {
    fail(res, err, 'Could not load voice radio');
  }
}

export async function postVoiceStart(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await startVoiceSession(userId, req.body?.targetUserId ? String(req.body.targetUserId) : undefined);
    res.json(await publicVoiceState(userId));
  } catch (err) {
    fail(res, err, 'Could not start voice date');
  }
}

export async function postVoiceClip(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await saveVoiceClip(userId, String(req.params.id || ''), String(req.body?.clip || ''));
    res.json(await publicVoiceState(userId));
  } catch (err) {
    fail(res, err, 'Could not save clip');
  }
}

export async function postVoiceDecide(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const session = await decideVoiceSession(userId, String(req.params.id || ''), Boolean(req.body?.like));
    if (session.status === 'ended') {
      try {
        await startVoiceSession(userId);
      } catch {
        /* keep the ended state if nobody else is queued */
      }
    }
    res.json(await publicVoiceState(userId));
  } catch (err) {
    fail(res, err, 'Could not save decision');
  }
}

export async function postVoiceSkip(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await skipVoiceSession(userId, req.body?.sessionId ? String(req.body.sessionId) : undefined);
    try {
      await startVoiceSession(userId);
    } catch {
      /* queue can be empty after a skip */
    }
    res.json(await publicVoiceState(userId));
  } catch (err) {
    fail(res, err, 'Could not skip');
  }
}

export async function postVoiceReveal(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await revealVoiceSession(userId, String(req.params.id || ''));
    res.json(await publicVoiceState(userId));
  } catch (err) {
    fail(res, err, 'Could not reveal');
  }
}

export async function getEmojiChallenges(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const rows = await listEmojiChallengesForUser(userId);
    const challenges = [];
    for (const row of rows) {
      const other = await getUserById(row.otherUserId);
      challenges.push({
        ...row,
        name: other?.name || 'Match',
        profilePicture: other?.profilePicture || null,
      });
    }
    res.json({ challenges });
  } catch (err) {
    fail(res, err, 'Could not load emoji challenges');
  }
}
