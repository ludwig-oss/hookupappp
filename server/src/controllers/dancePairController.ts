import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { sanitizeForStorage, LIMITS } from '../utils/sanitize.js';
import {
  addDanceMessage,
  agreeDancePair,
  answerDanceFollowup,
  chooseDanceMove,
  chooseDanceStyle,
  danceCatalogPayload,
  ejectDanceTalk,
  findDanceCandidate,
  getActiveDancePair,
  getDanceLock,
  lockMessage,
  markDanceSmoke,
  missDanceFollowup,
  nextDancePrompt,
  publicDancePair,
  startDancePair,
  startDanceTalk,
} from '../models/dancePair.js';
import { ensureMatchConversation } from '../models/chat.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

async function state(userId: string, music?: string) {
  const lock = await getDanceLock(userId);
  const pair = await getActiveDancePair(userId);
  const candidate = pair ? null : await findDanceCandidate(userId, music || 'pop');
  return {
    ...(await danceCatalogPayload(music)),
    lock: { ...lock, message: lockMessage(lock) },
    pair: pair ? await publicDancePair(pair, userId) : null,
    candidate,
  };
}

export async function getDanceState(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const music = typeof req.query.music === 'string' ? req.query.music : undefined;
  res.json(await state(userId, music));
}

export async function postDanceStart(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const music = String(req.body?.music || '');
    const partnerId = req.body?.partnerId ? String(req.body.partnerId) : undefined;
    const pair = await startDancePair(userId, music, partnerId);
    res.json(await state(userId, pair.music));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not start dance pairing' });
  }
}

async function mutate(
  req: Request,
  res: Response,
  work: (userId: string, pairId: string) => Promise<unknown>
) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await work(userId, String(req.params.id || ''));
    const pair = await getActiveDancePair(userId);
    res.json(await state(userId, pair?.music));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Dance pairing failed' });
  }
}

export async function postDanceAgree(req: Request, res: Response) {
  await mutate(req, res, (userId, pairId) => agreeDancePair(userId, pairId, req.body?.yes !== false));
}

export async function postDanceStyle(req: Request, res: Response) {
  const style = req.body?.style === 'together' ? 'together' : 'challenge';
  await mutate(req, res, (userId, pairId) => chooseDanceStyle(userId, pairId, style));
}

export async function postDanceMove(req: Request, res: Response) {
  await mutate(req, res, (userId, pairId) => chooseDanceMove(userId, pairId, String(req.body?.moveId || '')));
}

export async function postDanceMessage(req: Request, res: Response) {
  const text = sanitizeForStorage(req.body?.text, LIMITS.PROMPT) || '';
  await mutate(req, res, (userId, pairId) => addDanceMessage(userId, pairId, text));
}

export async function postDanceSmoke(req: Request, res: Response) {
  await mutate(req, res, (userId, pairId) => markDanceSmoke(userId, pairId));
}

export async function postDanceTalk(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const pair = await startDanceTalk(userId, String(req.params.id || ''));
    await ensureMatchConversation(
      pair.userA,
      pair.userB,
      'You both agreed to dance. This chat is open — give each other a chance.'
    ).catch(() => undefined);
    res.json(await state(userId, pair.music));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not open the chat' });
  }
}

export async function postDancePrompt(req: Request, res: Response) {
  await mutate(req, res, (userId, pairId) => nextDancePrompt(userId, pairId));
}

export async function postDanceEject(req: Request, res: Response) {
  await mutate(req, res, (userId, pairId) => ejectDanceTalk(userId, pairId));
}

export async function postDanceFollowup(req: Request, res: Response) {
  await mutate(req, res, (userId, pairId) => answerDanceFollowup(userId, pairId, req.body?.continueTalking === true));
}

export async function postDanceMiss(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const result = await missDanceFollowup(userId, String(req.params.id || ''));
    res.json({ ...(await state(userId, result.pair.music)), lock: { ...result.lock, message: lockMessage(result.lock) } });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not record the missed follow-up' });
  }
}
