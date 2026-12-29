import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { sanitizeForStorage, LIMITS } from '../utils/sanitize.js';
import { getUserById, updateUserProfile } from '../models/user.js';
import {
  addInnerCircleFriend,
  hashPhoneNumber,
  listInnerCircle,
  overlapPromptFor,
  removeInnerCircleFriend,
  saveHashedContacts,
  saveOverlapDecision,
} from '../models/circlePrivacy.js';
import {
  GROWTH_ICEBREAKERS,
  LIFE_CHAPTER_LABELS,
  normalizeConnectionMode,
  normalizeLifeChapters,
  rankGrowthAllies,
} from '../models/growthAllies.js';
import {
  currentHint,
  listIncomingWaves,
  listMutualWaveProfiles,
  refreshNearbyHint,
  sendVibeWave,
} from '../models/nearbyHints.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => sanitizeForStorage(item, LIMITS.SHORT_LABEL)).filter(Boolean))].slice(0, 8);
}

export async function getCircleStatus(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const user = await getUserById(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const circle = await listInnerCircle(userId);
  const friends = [];
  for (const link of circle) {
    const friend = await getUserById(link.friendUserId);
    if (!friend) continue;
    friends.push({ id: friend.id, name: friend.name, username: friend.username });
  }
  res.json({
    nearbyHintsEnabled: Boolean(user.nearbyHintsEnabled),
    hideFromMyCircle: user.hideFromMyCircle !== false,
    connectionMode: normalizeConnectionMode(user.connectionMode),
    growthGoals: user.growthGoals || [],
    growthCanHelp: user.growthCanHelp || [],
    growthNeedsHelp: user.growthNeedsHelp || [],
    lifeChapters: normalizeLifeChapters(user.lifeChapters),
    lifeChapterLabels: LIFE_CHAPTER_LABELS,
    comfortViewEnabled: Boolean(user.comfortViewEnabled),
    comfortViewSuggested: typeof user.age === 'number' && user.age >= 60 && !user.comfortViewEnabled,
    innerCircle: friends,
    icebreakers: GROWTH_ICEBREAKERS,
  });
}

export async function patchCirclePrefs(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const patch: Record<string, unknown> = {};
  if (typeof req.body?.nearbyHintsEnabled === 'boolean') patch.nearbyHintsEnabled = req.body.nearbyHintsEnabled;
  if (typeof req.body?.hideFromMyCircle === 'boolean') patch.hideFromMyCircle = req.body.hideFromMyCircle;
  if (req.body?.connectionMode) patch.connectionMode = normalizeConnectionMode(req.body.connectionMode);
  if (req.body?.growthGoals) patch.growthGoals = cleanList(req.body.growthGoals);
  if (req.body?.growthCanHelp) patch.growthCanHelp = cleanList(req.body.growthCanHelp);
  if (req.body?.growthNeedsHelp) patch.growthNeedsHelp = cleanList(req.body.growthNeedsHelp);
  if (req.body?.lifeChapters) patch.lifeChapters = normalizeLifeChapters(req.body.lifeChapters);
  if (typeof req.body?.comfortViewEnabled === 'boolean') patch.comfortViewEnabled = req.body.comfortViewEnabled;
  await updateUserProfile(userId, patch);
  return getCircleStatus(req, res);
}

export async function postHashedContacts(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const incoming = Array.isArray(req.body?.hashes) ? req.body.hashes : [];
  const phones = Array.isArray(req.body?.phones) ? req.body.phones : [];
  const hashes = [
    ...incoming.map((item: unknown) => String(item || '').toLowerCase()),
    ...phones.map((item: unknown) => hashPhoneNumber(String(item || ''))),
  ];
  const count = await saveHashedContacts(userId, hashes);
  res.json({ stored: count, note: 'Only one-way hashes are kept. Raw phone numbers are discarded.' });
}

export async function postInnerCircle(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const link = await addInnerCircleFriend(userId, sanitizeForStorage(req.body?.username || req.body?.friendUserId, 40));
    res.json({ link });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Could not add friend' });
  }
}

export async function deleteInnerCircle(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  await removeInnerCircleFriend(userId, String(req.params.friendUserId || ''));
  res.json({ ok: true });
}

export async function getOverlapPrompt(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json(await overlapPromptFor(userId, String(req.params.userId || '')));
}

export async function postOverlapDecision(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const decision = req.body?.decision === 'continue' ? 'continue' : 'hide';
  await saveOverlapDecision(userId, String(req.body?.targetUserId || ''), decision);
  res.json({ ok: true, decision });
}

export async function getNearbyHint(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const rawHint = (await refreshNearbyHint(userId)) || (await currentHint(userId));
  const hint = rawHint
    ? {
        hintId: rawHint.hintId,
        matchPercent: rawHint.matchPercent,
        sharedInterest: rawHint.sharedInterest,
        message: rawHint.message,
      }
    : null;
  const incoming = await listIncomingWaves(userId);
  const mutual = await listMutualWaveProfiles(userId);
  res.json({ hint, incomingCount: incoming.length, mutual });
}

export async function postVibeWave(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await sendVibeWave(userId));
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Could not send a Vibe Wave' });
  }
}

export async function getGrowthAllies(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ people: await rankGrowthAllies(userId), icebreakers: GROWTH_ICEBREAKERS });
}
