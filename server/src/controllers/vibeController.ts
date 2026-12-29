import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getUserById, updateUserProfile } from '../models/user.js';
import { curateDjSet, normalizeDealbreakers, rankVibeQueue } from '../models/vibeDiscovery.js';
import {
  addGreenFlag,
  createGreenFlagInvite,
  getGreenFlagInvite,
  listDueCheckins,
  listGreenFlags,
  saveCheckinResponse,
  type CheckinResponse,
} from '../models/productExtras.js';
import { createMessage } from '../models/chat.js';
import { flagEnabledForRole, getAppConfig } from '../models/appConfig.js';
import { resolveRole } from '../models/roles.js';

async function requireFlag(userId: string, flagName: string, res: Response): Promise<boolean> {
  const [config, role] = await Promise.all([getAppConfig(), resolveRole(userId)]);
  if (!flagEnabledForRole(config.featureFlags[flagName], role)) {
    res.status(404).json({ error: 'This feature is not available right now.' });
    return false;
  }
  return true;
}

function userIdOf(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

export async function getVibeStatus(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    const until = user.freeTonightUntil || null;
    const freeTonight = Boolean(until && new Date(until).getTime() > Date.now());
    res.json({
      dealbreakers: user.dealbreakers || [],
      freeTonight,
      freeTonightUntil: freeTonight ? until : null,
      freeTonightActivity: freeTonight ? user.freeTonightActivity || 'Coffee' : null,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load discovery status' });
  }
}

export async function getVibeQueue(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!(await requireFlag(userId, 'enableVibeRadio', res))) return;
    const q = String(req.query.q || '');
    const seedUserId = typeof req.query.seedUserId === 'string' ? req.query.seedUserId : null;
    const result = await rankVibeQueue(userId, q, seedUserId);
    void import('../models/dailyMomentum.js').then(({ recordMomentum }) => recordMomentum(userId, 'picks')).catch(() => undefined);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not search vibes' });
  }
}

export async function postMoreLikeThis(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!(await requireFlag(userId, 'enableVibeRadio', res))) return;
    const seedUserId = String(req.body?.userId || '');
    const tag = String(req.body?.tag || '').trim();
    if (!seedUserId && !tag) return res.status(400).json({ error: 'Pick a profile or tag' });
    const result = await rankVibeQueue(userId, tag, seedUserId || null);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not queue similar people' });
  }
}

export async function postDjSet(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!(await requireFlag(userId, 'enableMatchmakerDJ', res))) return;
    const set = await curateDjSet(userId, typeof req.body?.pivot === 'string' ? req.body.pivot : null);
    if (!set) return res.status(404).json({ error: 'Account not found' });
    res.json(set);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not start Matchmaker DJ' });
  }
}

export async function postFreeTonight(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!(await requireFlag(userId, 'enableLiveMeetupWindow', res))) return;
    const on = req.body?.on === true;
    const activity = ['Coffee', 'Walk', 'Quick Drink'].includes(String(req.body?.activity || ''))
      ? (req.body.activity as 'Coffee' | 'Walk' | 'Quick Drink')
      : 'Coffee';
    const user = await updateUserProfile(userId, {
      freeTonightUntil: on ? new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() : null,
      freeTonightActivity: on ? activity : null,
    });
    res.json({
      freeTonight: Boolean(user?.freeTonightUntil && new Date(user.freeTonightUntil).getTime() > Date.now()),
      freeTonightUntil: user?.freeTonightUntil || null,
      freeTonightActivity: user?.freeTonightActivity || null,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not update Free Tonight' });
  }
}

export async function postDealbreakers(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const dealbreakers = normalizeDealbreakers(req.body?.dealbreakers);
    const user = await updateUserProfile(userId, { dealbreakers });
    res.json({ dealbreakers: user?.dealbreakers || [] });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save dealbreakers' });
  }
}

export async function postGreenFlagInvite(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const invite = await createGreenFlagInvite(userId);
    res.json({ token: invite.token, expiresAt: invite.expiresAt, path: `/vouch/${invite.token}` });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not create invite' });
  }
}

export async function getMyGreenFlags(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    res.json({ flags: await listGreenFlags(userId) });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load green flags' });
  }
}

export async function getPublicVouch(req: Request, res: Response) {
  try {
    const invite = await getGreenFlagInvite(String(req.params.token || ''));
    if (!invite || new Date(invite.expiresAt).getTime() < Date.now()) {
      return res.status(404).json({ error: 'This invite is no longer valid' });
    }
    const user = await getUserById(invite.userId);
    if (!user) return res.status(404).json({ error: 'Profile not found' });
    res.json({ firstName: String(user.name || 'them').split(' ')[0] });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not open invite' });
  }
}

export async function postPublicVouch(req: Request, res: Response) {
  try {
    const invite = await getGreenFlagInvite(String(req.params.token || ''));
    if (!invite || new Date(invite.expiresAt).getTime() < Date.now()) {
      return res.status(404).json({ error: 'This invite is no longer valid' });
    }
    const friendName = String(req.body?.friendName || '').trim();
    const note = String(req.body?.note || '').trim();
    if (!friendName || note.length < 8) return res.status(400).json({ error: 'Add your name and a one-sentence vouch' });
    const flag = await addGreenFlag({ userId: invite.userId, friendName, note });
    res.json({ ok: true, flag: { friendName: flag.friendName, note: flag.note } });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save vouch' });
  }
}

export async function getDueCheckins(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await listDueCheckins(userId);
    res.json({
      checkins: rows.map((row) => ({
        id: row.id,
        otherUserId: row.userA === userId ? row.userB : row.userA,
        acceptedAt: row.acceptedAt,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load check-ins' });
  }
}

export async function postCheckin(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const response = String(req.body?.response || '') as CheckinResponse;
    if (!['yes', 'no', 'later'].includes(response)) return res.status(400).json({ error: 'Pick a response' });
    if (response === 'later') {
      return res.json({ ok: true, mutual: false, snoozed: true });
    }
    const saved = await saveCheckinResponse(String(req.body?.id || ''), userId, response);
    if (!saved) return res.status(404).json({ error: 'Check-in not found' });
    const mutual = saved.responseA === 'yes' && saved.responseB === 'yes';
    if (mutual) {
      const other = saved.userA === userId ? saved.userB : saved.userA;
      await createMessage({
        fromUserId: userId,
        toUserId: other,
        content: 'You both want a second date. Pick a public time that works for both of you.',
        kind: 'system',
      }).catch(() => undefined);
    }
    res.json({ ok: true, mutual });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save check-in' });
  }
}
