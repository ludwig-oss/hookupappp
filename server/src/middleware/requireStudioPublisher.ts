import { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth.js';
import { dbContext } from '../db/context.js';
import { canPublishStudio } from '../models/studioMedia.js';

/** Requires authenticateToken first. ADMIN always; GUIDE only when the Studio publisher flag is on. */
export const requireStudioPublisher = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const allowed = await canPublishStudio(req.userId);
    if (!allowed) {
      return res.status(403).json({ error: 'Studio publishing is limited to admins.' });
    }
    return dbContext.run({ mode: 'system' }, () => next());
  } catch (error) {
    console.error('Studio publisher check failed:', error);
    return res.status(500).json({ error: 'Could not check Studio access.' });
  }
};
