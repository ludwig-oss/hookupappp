import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getUserById, updateUserProfile } from '../models/user.js';
import { createFeatureFeedback, type PulseSentiment } from '../models/featureFeedback.js';
import { flagEnabledForRole, getAppConfig } from '../models/appConfig.js';
import { resolveRole } from '../models/roles.js';

const SENTIMENTS: PulseSentiment[] = ['loving', 'good', 'needs_improvement'];
const DAY_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 45 * DAY_MS;
const SESSION_GAP_MS = 30 * 60 * 1000;

function userIdOf(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function accountAgeDays(user: { createdAt?: string | Date | null; id: string }): number {
  const raw = user.createdAt || (Number.isFinite(Number(user.id)) ? Number(user.id) : Date.now());
  const created = new Date(raw).getTime();
  if (!Number.isFinite(created)) return 0;
  return Math.floor((Date.now() - created) / DAY_MS);
}

export async function postSessionPing(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    const last = user.lastSessionAt ? new Date(user.lastSessionAt).getTime() : 0;
    const shouldCount = !last || Date.now() - last >= SESSION_GAP_MS;
    const sessionCount = (user.sessionCount || 0) + (shouldCount ? 1 : 0);
    const updated = await updateUserProfile(userId, {
      sessionCount,
      lastSessionAt: new Date().toISOString(),
    });
    res.json({ sessionCount: updated?.sessionCount ?? sessionCount });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not record session' });
  }
}

export async function getPulseStatus(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    const role = await resolveRole(userId);
    const config = await getAppConfig();
    const flagOn = flagEnabledForRole(config.featureFlags.enableFeaturePulse, role);
    const ageDays = accountAgeDays(user);
    const sessions = user.sessionCount || 0;
    const lastPulse = user.lastFeaturePulseAt ? new Date(user.lastFeaturePulseAt).getTime() : 0;
    const cooledDown = !lastPulse || Date.now() - lastPulse >= COOLDOWN_MS;
    const eligible = flagOn && cooledDown && (ageDays >= 10 || sessions >= 15);
    res.json({
      show: eligible,
      ageDays,
      sessionCount: sessions,
      cooldownDays: 45,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load pulse status' });
  }
}

export async function postFeatureFeedback(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const sentiment = String(req.body?.sentiment || '') as PulseSentiment;
    if (!SENTIMENTS.includes(sentiment)) {
      return res.status(400).json({ error: 'Pick how the app feels so far.' });
    }
    const wishText = String(req.body?.wishText || '').trim();
    const categoryTag = String(req.body?.categoryTag || '').trim() || null;
    const source = String(req.body?.source || 'pulse');
    const row = await createFeatureFeedback({ userId, sentiment, wishText, categoryTag });
    if (source !== 'settings') {
      await updateUserProfile(userId, { lastFeaturePulseAt: new Date().toISOString() });
    }
    res.json({ ok: true, feedback: { id: row.id, status: row.status } });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save your note' });
  }
}

export async function postPulseDismiss(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    await updateUserProfile(userId, { lastFeaturePulseAt: new Date().toISOString() });
    res.json({ ok: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not dismiss' });
  }
}
