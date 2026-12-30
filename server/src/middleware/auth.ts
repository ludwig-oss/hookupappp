import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { dbContext, runWithSystem } from '../db/context.js';
import { getUserById } from '../models/user.js';
import { ensureFounderAdmin, isFounderUser } from '../models/founder.js';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production (min 32 characters). Set it in server/.env');
  }
  return secret || 'dev-only-secret-do-not-use-in-production';
}

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      userId?: string | number;
      email?: string;
      tokenVersion?: number;
    };
    const uid = decoded.userId != null ? String(decoded.userId) : '';
    if (!uid) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    // Suspension gate (serious-users only enforcement)
    try {
      const loaded = await runWithSystem(() => getUserById(uid));
      const u = loaded ? await runWithSystem(() => ensureFounderAdmin(loaded)) : loaded;
      const until = u?.suspensionUntil ? new Date(u.suspensionUntil).getTime() : 0;
      if (until && until > Date.now() && !isFounderUser(u)) {
        return res.status(403).json({
          error: u?.suspensionReason || 'Account suspended',
          suspensionUntil: u?.suspensionUntil,
        });
      }
      const tokenVersion = typeof decoded.tokenVersion === 'number' ? decoded.tokenVersion : 0;
      const currentVersion = typeof u?.tokenVersion === 'number' ? u.tokenVersion : 0;
      if (u && tokenVersion !== currentVersion) {
        return res.status(401).json({ error: 'Session expired. Sign in again.', code: 'SESSION_REVOKED' });
      }
    } catch {
      // If user lookup fails, continue; token auth still works for dev/offline
    }

    req.userId = uid;
    req.userEmail = decoded.email ? String(decoded.email).toLowerCase() : undefined;
    // Identity is the verified token. Client-supplied user ids are overwritten so fallbacks cannot impersonate.
    if (req.body && typeof req.body === 'object') {
      req.body.userId = uid;
      req.body.fromUserId = uid;
      if ('viewerId' in req.body) req.body.viewerId = uid;
    }
    if (req.query && typeof req.query === 'object') {
      if ('userId' in req.query) (req.query as { userId?: string }).userId = uid;
    }
    dbContext.run({ mode: 'user', userId: uid }, () => next());
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

/** Sets userId when a valid token is present; continues without auth otherwise. */
export const optionalAuthenticateToken = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId?: string | number };
    const uid = decoded.userId != null ? String(decoded.userId) : '';
    if (uid) {
      req.userId = uid;
      return dbContext.run({ mode: 'user', userId: uid }, () => next());
    }
  } catch {
    /* anonymous feed */
  }
  next();
};








