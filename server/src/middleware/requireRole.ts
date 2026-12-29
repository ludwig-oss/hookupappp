import { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth.js';
import { dbContext } from '../db/context.js';
import { resolveRole, type AppRole } from '../models/roles.js';

export function requireRole(...allowed: AppRole[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const role = await resolveRole(req.userId);
      (req as AuthRequest & { role?: AppRole }).role = role;
      if (!allowed.includes(role)) {
        return res.status(403).json({ error: 'You do not have access to this area.' });
      }
      if (role === 'ADMIN' || role === 'GUIDE') {
        return dbContext.run({ mode: 'system' }, () => next());
      }
      return next();
    } catch (error) {
      console.error('Role check failed:', error);
      return res.status(500).json({ error: 'Could not check access.' });
    }
  };
}

export const requireAdminRole = requireRole('ADMIN');
export const requireStaffRole = requireRole('ADMIN', 'GUIDE');
