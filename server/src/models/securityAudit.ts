import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';

export type AuditEvent =
  | 'login'
  | 'login_new_device'
  | 'password_change'
  | 'email_change'
  | 'account_delete'
  | 'session_revoke'
  | 'campus_verify';

export interface SecurityAuditRow {
  id: string;
  userId: string;
  event: AuditEvent;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

const PATH = join(process.cwd(), 'server', 'data', 'security-audit.json');

async function readJson(): Promise<SecurityAuditRow[]> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeAudit(input: {
  userId: string;
  event: AuditEvent;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  const row: SecurityAuditRow = {
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    userId: input.userId,
    event: input.event,
    ip: input.ip || null,
    userAgent: input.userAgent || null,
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO security_audit_log (id, user_id, event, ip, user_agent, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [row.id, row.userId, row.event, row.ip, row.userAgent, row.createdAt]
    ).catch(() => undefined);
    return;
  }
  const rows = await readJson();
  rows.push(row);
  await writeJsonFile(PATH, rows.slice(-2000));
}

export async function lastLoginAgent(userId: string): Promise<string | null> {
  if (usePostgres()) {
    const res = await query<{ user_agent: string | null }>(
      `SELECT user_agent FROM security_audit_log WHERE user_id = $1 AND event IN ('login','login_new_device') ORDER BY created_at DESC LIMIT 1`,
      [userId]
    ).catch(() => ({ rows: [] as Array<{ user_agent: string | null }> }));
    return res.rows[0]?.user_agent || null;
  }
  const rows = (await readJson()).filter((row) => row.userId === userId && (row.event === 'login' || row.event === 'login_new_device'));
  return rows.length ? rows[rows.length - 1].userAgent : null;
}
