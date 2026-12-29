import { createHmac, timingSafeEqual } from 'crypto';
import { getJwtSecret } from './authToken.js';

const DEFAULT_TTL_MS = 10 * 60 * 1000;

export function signMediaToken(ownerId: string, resource: string, ttlMs = DEFAULT_TTL_MS): string {
  const exp = Date.now() + ttlMs;
  const payload = `${ownerId}|${resource}|${exp}`;
  const sig = createHmac('sha256', getJwtSecret()).update(payload).digest('hex');
  return Buffer.from(`${payload}|${sig}`).toString('base64url');
}

export function verifyMediaToken(token: string): { ownerId: string; resource: string } | null {
  try {
    const raw = Buffer.from(token, 'base64url').toString('utf8');
    const parts = raw.split('|');
    if (parts.length !== 4) return null;
    const [ownerId, resource, expRaw, sig] = parts;
    const exp = Number(expRaw);
    if (!ownerId || !resource || !Number.isFinite(exp) || exp < Date.now()) return null;
    const payload = `${ownerId}|${resource}|${exp}`;
    const expected = createHmac('sha256', getJwtSecret()).update(payload).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return { ownerId, resource };
  } catch {
    return null;
  }
}

export function signedMediaPath(ownerId: string, resource: string): string {
  return `/api/media/signed?token=${encodeURIComponent(signMediaToken(ownerId, resource))}`;
}
