import { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getRecapStats, getRecapStatus, type RecapPeriodType } from '../services/recap.js';

export async function getStatus(req: AuthRequest, res: Response) {
  try {
    res.json(getRecapStatus());
  } catch (err) {
    console.error('recap status', err);
    res.status(500).json({ error: 'Could not load Recap status' });
  }
}

export async function getRecap(req: AuthRequest, res: Response) {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const raw = String(req.query.period || req.query.kind || '').toLowerCase();
    const status = getRecapStatus();
    const fallback: RecapPeriodType = status.featured?.periodType === 'year' ? 'year' : 'monthly';
    const period: RecapPeriodType =
      raw === 'year' || raw === 'year-end' ? 'year' : raw === 'monthly' ? 'monthly' : fallback;
    const force = process.env.NODE_ENV !== 'production' && String(req.query.preview || '') === '1';
    const result = await getRecapStats(userId, period, { force });
    res.json({
      cached: result.cached,
      periodType: result.window.periodType,
      periodKey: result.window.periodKey,
      label: result.window.label,
      stats: result.stats,
    });
  } catch (err: unknown) {
    const status = typeof err === 'object' && err && 'status' in err ? Number((err as { status: number }).status) : 500;
    const message = err instanceof Error ? err.message : 'Could not load Recap';
    if (status === 403) return res.status(403).json({ error: message, code: 'RECAP_LOCKED' });
    console.error('recap recap', err);
    res.status(500).json({ error: 'Could not load Recap' });
  }
}
