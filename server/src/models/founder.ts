import type { User } from './user.js';

export function founderEmail(): string {
  return String(process.env.FOUNDER_EMAIL || '').trim().toLowerCase();
}

export function founderUserId(): string {
  return String(process.env.FOUNDER_USER_ID || '').trim();
}

export function isFounderUserId(userId: string | undefined): boolean {
  const id = founderUserId();
  return Boolean(id && userId && String(userId) === id);
}

export function isFounderUser(user: Pick<User, 'id' | 'email'> | null | undefined): boolean {
  if (!user) return false;
  if (isFounderUserId(user.id != null ? String(user.id) : undefined)) return true;
  const email = founderEmail();
  return Boolean(email && String(user.email || '').trim().toLowerCase() === email);
}

/** Drop demotion and suspension writes against the founder account. */
export function protectFounderUpdates<T extends Partial<User>>(
  user: Pick<User, 'id' | 'email'> | null | undefined,
  updates: T
): T {
  if (!isFounderUser(user) || !updates || typeof updates !== 'object') return updates;
  const next = { ...updates };
  if ('role' in next && next.role !== 'ADMIN') {
    delete next.role;
  }
  if (next.suspensionUntil) {
    delete next.suspensionUntil;
    delete next.suspensionReason;
  }
  return next;
}

export async function ensureFounderAdmin(user: User): Promise<User> {
  if (!isFounderUser(user)) return user;
  const needsRole = user.role !== 'ADMIN';
  const needsClear = Boolean(user.suspensionUntil || user.suspensionReason);
  if (!needsRole && !needsClear) {
    return { ...user, role: 'ADMIN', suspensionUntil: null, suspensionReason: null };
  }
  const { updateUserProfile } = await import('./user.js');
  const updated = await updateUserProfile(String(user.id), {
    role: 'ADMIN',
    suspensionUntil: null,
    suspensionReason: null,
  });
  return updated
    ? { ...updated, role: 'ADMIN', suspensionUntil: null, suspensionReason: null }
    : { ...user, role: 'ADMIN', suspensionUntil: null, suspensionReason: null };
}
