import { Response } from 'express';
import { purgeAccount, setAccountPaused } from '../models/accountLifecycle.js';
import { recordExitReason, type ExitReason } from '../models/productExtras.js';
import type { AuthRequest } from '../middleware/auth.js';
import { writeAudit } from '../models/securityAudit.js';

const EXIT_REASONS: ExitReason[] = ['met_someone', 'taking_a_break', 'overwhelming', 'other'];

export async function pauseAccount(req: AuthRequest, res: Response) {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Sign in required' });
    const paused = req.body?.paused === true || req.body?.isPaused === true;
    const user = await setAccountPaused(userId, paused);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    return res.json({ isPaused: user.isPaused === true });
  } catch (err) {
    console.error('Pause account error:', err);
    return res.status(500).json({ error: 'Could not update pause. Try again.' });
  }
}

export async function deleteAccount(req: AuthRequest, res: Response) {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Sign in required' });
    if (req.body?.confirm !== 'DELETE') {
      return res.status(400).json({
        error: 'Confirm account deletion by sending confirm: "DELETE".',
        confirmationRequired: true,
      });
    }
    const reason = String(req.body?.reason || '');
    if (EXIT_REASONS.includes(reason as ExitReason)) {
      await recordExitReason(reason as ExitReason).catch(() => undefined);
    }
    await writeAudit({
      userId,
      event: 'account_delete',
      ip: String(req.headers['x-forwarded-for'] || req.ip || ''),
      userAgent: String(req.headers['user-agent'] || ''),
    }).catch(() => undefined);
    await purgeAccount(userId);
    return res.json({ ok: true });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 404) return res.status(404).json({ error: 'Account not found' });
    if (status === 403) return res.status(403).json({ error: err instanceof Error ? err.message : 'Forbidden' });
    console.error('Delete account error:', err);
    return res.status(500).json({ error: 'Could not delete the account. Try again.' });
  }
}
