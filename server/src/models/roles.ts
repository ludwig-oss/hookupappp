import { getUserById, type User } from './user.js';
import { isAdminUserId } from '../middleware/requireAdmin.js';
import { isFounderUser, isFounderUserId } from './founder.js';

export type AppRole = 'USER' | 'GUIDE' | 'ADMIN';

export function normalizeRole(value: unknown): AppRole {
  if (value === 'GUIDE' || value === 'ADMIN') return value;
  return 'USER';
}

export async function resolveRole(userId: string | undefined): Promise<AppRole> {
  if (!userId) return 'USER';
  if (isAdminUserId(userId) || isFounderUserId(userId)) return 'ADMIN';
  const user = await getUserById(userId);
  if (isFounderUser(user)) return 'ADMIN';
  return normalizeRole(user?.role);
}

export function isStaffRole(role: AppRole): boolean {
  return role === 'ADMIN' || role === 'GUIDE';
}

export function publicRoleFields(user: Pick<User, 'id' | 'email' | 'role'> | null | undefined) {
  const role = isFounderUser(user) ? 'ADMIN' : normalizeRole(user?.role);
  return {
    role,
    isAppGuide: role === 'GUIDE' || role === 'ADMIN',
  };
}
