import type { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth.js';

/** The signed-in person may only act as themselves. Client-supplied ids are ignored. */
export function requireSelf(paramName = 'userId') {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const sessionId = req.userId;
    if (!sessionId) return res.status(401).json({ error: 'Authentication required' });
    const claimed = String(
      (req.params as Record<string, string>)[paramName] ||
        (req.body && (req.body.targetUserId || req.body.ownerId)) ||
        ''
    );
    if (claimed && claimed !== sessionId) {
      return res.status(403).json({ error: 'You can only change your own account.' });
    }
    next();
  };
}

export function sessionUserId(req: AuthRequest): string {
  return String(req.userId || '');
}
