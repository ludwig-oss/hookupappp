import { getUserById, type User } from './user.js';
import { isAdminUserId } from '../middleware/requireAdmin.js';

export type AppRole = 'USER' | 'GUIDE' | 'ADMIN';

export function normalizeRole(value: unknown): AppRole {
  if (value === 'GUIDE' || value === 'ADMIN') return value;
  return 'USER';
}

export async function resolveRole(userId: string | undefined): Promise<AppRole> {
  if (!userId) return 'USER';
  if (isAdminUserId(userId)) return 'ADMIN';
  const user = await getUserById(userId);
  return normalizeRole(user?.role);
}

export function isStaffRole(role: AppRole): boolean {
  return role === 'ADMIN' || role === 'GUIDE';
}

export function publicRoleFields(user: Pick<User, 'role'> | null | undefined) {
  const role = normalizeRole(user?.role);
  return {
    role,
    isAppGuide: role === 'GUIDE' || role === 'ADMIN',
  };
}
