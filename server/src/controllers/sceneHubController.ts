import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { sanitizeForStorage, LIMITS } from '../utils/sanitize.js';
import { freezeStreak, isThoughtfulOpener, momentumStatus, recordMomentum, type MomentumAction } from '../models/dailyMomentum.js';
import { clearLiveScene, getLiveScene, listNearbyScenePeople, normalizeSceneMode, setLiveScene } from '../models/liveScene.js';
import { createChallenge, listChallengesFor, updateChallenge, type ChallengeKind } from '../models/sceneChallenge.js';
import {
  addProfileReaction,
  listDoubleDateLinks,
  listMissedVibes,
  listProfileReactions,
  recordMissedVibe,
  requestDoubleDate,
  respondDoubleDate,
} from '../models/sideTwist.js';
import { getUserById, getUserByUsername, updateUserProfile } from '../models/user.js';
import { writeAudit } from '../models/securityAudit.js';
import { ensureMatchConversation } from '../models/chat.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

export async function getMomentumStatus(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json(await momentumStatus(userId));
}

export async function postMomentumAction(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const action = String(req.body?.action || '') as MomentumAction;
  if (!['picks', 'opener', 'reply', 'scene'].includes(action)) {
    return res.status(400).json({ error: 'Unknown progress action' });
  }
  if (action === 'opener' && req.body?.content && !isThoughtfulOpener(String(req.body.content))) {
    return res.status(400).json({ error: 'Send a prompt-based opener or voice note, not a one-word text.' });
  }
  res.json(await recordMomentum(userId, action).then(() => momentumStatus(userId)));
}

export async function postStreakFreeze(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json(await freezeStreak(userId));
}

export async function getSceneStatus(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const mine = await getLiveScene(userId);
  const people = await listNearbyScenePeople(userId, mine?.mode || null);
  const challenges = await listChallengesFor(userId);
  res.json({ scene: mine, people, challenges });
}

export async function postSceneCheckIn(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const mode = normalizeSceneMode(req.body?.mode);
  if (!mode) return res.status(400).json({ error: 'Pick a Live Scene mode' });
  const scene = await setLiveScene({
    userId,
    mode,
    venueLabel: sanitizeForStorage(req.body?.venueLabel, LIMITS.SHORT_LABEL) || null,
    detail: sanitizeForStorage(req.body?.detail, LIMITS.PROMPT) || null,
    musicPref: sanitizeForStorage(req.body?.musicPref, LIMITS.SHORT_LABEL) || null,
  });
  await recordMomentum(userId, 'scene');
  res.json({ scene });
}

export async function postSceneClear(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  await clearLiveScene(userId);
  res.json({ ok: true });
}

export async function postSceneChallenge(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const kind = String(req.body?.kind || '') as ChallengeKind;
  if (!['dance', 'dj_duel', 'coffee_break'].includes(kind)) {
    return res.status(400).json({ error: 'Unknown challenge' });
  }
  const prompt = sanitizeForStorage(req.body?.prompt, LIMITS.PROMPT) || (
    kind === 'dance' ? 'Hit the smoothest two-step' : kind === 'dj_duel' ? 'Vote the next track vibe' : 'Quick 15-min coffee break?'
  );
  const challenge = await createChallenge({
    fromUserId: userId,
    toUserId: req.body?.toUserId ? String(req.body.toUserId) : null,
    kind,
    prompt,
    payload: req.body?.payload && typeof req.body.payload === 'object' ? req.body.payload : {},
  });
  res.json({ challenge });
}

export async function postSceneChallengeRespond(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const status = req.body?.accept === false ? 'declined' : 'accepted';
  const challenge = await updateChallenge(String(req.params.id || ''), userId, status);
  if (!challenge) return res.status(404).json({ error: 'Challenge not found' });
  if (status === 'accepted') {
    await ensureMatchConversation(userId, challenge.fromUserId).catch(() => undefined);
    await recordMomentum(userId, 'scene');
  }
  res.json({ challenge });
}

export async function postCampusVerify(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const email = sanitizeForStorage(req.body?.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.edu$/i.test(email) && !/\.edu\./i.test(email) && !email.endsWith('.ac.uk')) {
    return res.status(400).json({ error: 'Use a university email ending in .edu or a campus domain.' });
  }
  await updateUserProfile(userId, { campusEmail: email, campusVerified: true });
  await writeAudit({ userId, event: 'campus_verify' });
  res.json({ campusVerified: true, campusEmail: email });
}

export async function postMissedVibe(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  await recordMissedVibe(userId, String(req.body?.targetUserId || ''));
  res.json({ ok: true });
}

export async function getMissedVibes(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ people: await listMissedVibes(userId) });
}

export async function postProfileReaction(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const toUserId = String(req.body?.toUserId || '');
  if (!toUserId || toUserId === userId) return res.status(400).json({ error: 'Pick a profile to react to' });
  const reaction = await addProfileReaction({
    fromUserId: userId,
    toUserId,
    sticker: String(req.body?.sticker || ''),
    note: sanitizeForStorage(req.body?.note, LIMITS.PROMPT) || null,
  });
  res.json({ reaction });
}

export async function getProfileReactions(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ reactions: await listProfileReactions(String(req.params.userId || '')) });
}

export async function postDoubleDate(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const username = sanitizeForStorage(req.body?.username, 20).toLowerCase();
  const friend = username ? await getUserByUsername(username) : await getUserById(String(req.body?.friendUserId || ''));
  if (!friend || String(friend.id) === userId) return res.status(404).json({ error: 'Friend not found' });
  const link = await requestDoubleDate(userId, String(friend.id));
  res.json({ link });
}

export async function postDoubleDateRespond(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const link = await respondDoubleDate(String(req.params.id || ''), userId, req.body?.accept !== false);
  if (!link) return res.status(404).json({ error: 'Invite not found' });
  res.json({ link });
}

export async function getDoubleDate(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ links: await listDoubleDateLinks(userId) });
}
