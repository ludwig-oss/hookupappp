import { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth.js';
import { dbContext } from '../db/context.js';
import { getUserById } from '../models/user.js';
import { isFounderUser, isFounderUserId } from '../models/founder.js';

export function isAdminUserId(userId: string | undefined): boolean {
  if (!userId) return false;
  if (isFounderUserId(userId)) return true;
  const ids = (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.includes(userId);
}

/** Requires authenticateToken first. */
export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const userId = req.userId;
  const headerSecret = req.headers['x-admin-secret'];
  const envSecret = process.env.ADMIN_SECRET?.trim();

  if (envSecret && headerSecret === envSecret) {
    return dbContext.run({ mode: 'system' }, () => next());
  }
  if (isAdminUserId(userId)) {
    return dbContext.run({ mode: 'system' }, () => next());
  }
  if (userId) {
    const user = await getUserById(userId);
    if (user?.role === 'ADMIN' || isFounderUser(user)) {
      return dbContext.run({ mode: 'system' }, () => next());
    }
  }
  return res.status(403).json({ error: 'Admin access required' });
};
