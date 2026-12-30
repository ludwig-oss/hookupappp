import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import {
  ackMatchHealthAlarm,
  clearMatchHealthSimulation,
  getMatchHealth,
  simulateMatchHealthIdle,
  snoozeMatchHealthAlarm,
  turnOffMatchHealthAlarm,
  updateMatchHealthPrefs,
} from '../models/matchHealth.js';

function uid(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function fail(res: Response, err: unknown, fallback: string) {
  res.status(400).json({ error: err instanceof Error ? err.message : fallback });
}

export async function getHealth(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await getMatchHealth(userId));
  } catch (err) {
    fail(res, err, 'Could not load Match Health');
  }
}

export async function postPrefs(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await updateMatchHealthPrefs(userId, req.body || {}));
  } catch (err) {
    fail(res, err, 'Could not save alarm settings');
  }
}

export async function postSnooze(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await snoozeMatchHealthAlarm(userId, Number(req.body?.minutes) || 30));
  } catch (err) {
    fail(res, err, 'Could not snooze alarm');
  }
}

export async function postOff(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await turnOffMatchHealthAlarm(userId));
  } catch (err) {
    fail(res, err, 'Could not turn off alarm');
  }
}

export async function postAck(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    res.json(await ackMatchHealthAlarm(userId));
  } catch (err) {
    fail(res, err, 'Could not record alarm');
  }
}

export async function postSimulateIdle(req: Request, res: Response) {
  const userId = uid(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (req.body?.clear) {
      res.json(await clearMatchHealthSimulation(userId));
      return;
    }
    res.json(await simulateMatchHealthIdle(userId, Number(req.body?.hours) || 36));
  } catch (err) {
    fail(res, err, 'Could not simulate idle health');
  }
}
