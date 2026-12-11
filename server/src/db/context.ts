import { AsyncLocalStorage } from 'async_hooks';

export type DbContext = {
  /** user: signed-in session. public: anonymous read of public rows. system: migrations, auth, and admin only. */
  mode: 'user' | 'public' | 'system';
  userId?: string;
};

export const dbContext = new AsyncLocalStorage<DbContext>();

export function runWithUser<T>(userId: string, fn: () => T): T {
  return dbContext.run({ mode: 'user', userId }, fn);
}

export function runWithSystem<T>(fn: () => T): T {
  return dbContext.run({ mode: 'system' }, fn);
}

export function getDbContext(): DbContext | undefined {
  return dbContext.getStore();
}

/** True only for explicit system/admin work. User requests must not use this. */
export function isSystemDb(): boolean {
  return getDbContext()?.mode === 'system';
}

/** Signed-in user id bound to this query, if the session is a user session. */
export function sessionUserId(): string | undefined {
  const ctx = getDbContext();
  return ctx?.mode === 'user' && ctx.userId ? ctx.userId : undefined;
}
