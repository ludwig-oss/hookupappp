import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getUserById, updateUserProfile } from '../models/user.js';
import { writeAudit } from '../models/securityAudit.js';
import { verifyMediaToken } from '../utils/signedMedia.js';

export async function revokeSessions(req: Request, res: Response) {
  const userId = String((req as AuthRequest).userId || '');
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const user = await getUserById(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const nextVersion = (user.tokenVersion || 0) + 1;
  await updateUserProfile(userId, { tokenVersion: nextVersion });
  await writeAudit({
    userId,
    event: 'session_revoke',
    ip: String(req.headers['x-forwarded-for'] || req.ip || ''),
    userAgent: String(req.headers['user-agent'] || ''),
  });
  res.json({ ok: true, tokenVersion: nextVersion });
}

export async function getSignedMedia(req: Request, res: Response) {
  const token = String(req.query.token || '');
  const parsed = verifyMediaToken(token);
  if (!parsed) return res.status(403).json({ error: 'This media link expired.' });
  const owner = await getUserById(parsed.ownerId);
  if (!owner) return res.status(404).json({ error: 'Not found' });
  if (parsed.resource === 'id-image') {
    const image = owner.publicFigureIdImage;
    if (!image) return res.status(404).json({ error: 'Not found' });
    return res.json({ url: image, expiresInSec: 600 });
  }
  if (parsed.resource === 'profile-photo') {
    return res.json({ url: owner.profilePicture || null, expiresInSec: 600 });
  }
  return res.status(404).json({ error: 'Unknown media' });
}
