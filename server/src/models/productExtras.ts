import { randomBytes } from 'crypto';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';

export type ExitReason = 'met_someone' | 'taking_a_break' | 'overwhelming' | 'other';
export type CheckinResponse = 'yes' | 'no' | 'later';

export interface GreenFlag {
  id: string;
  userId: string;
  friendName: string;
  note: string;
  createdAt: string;
}

export interface GreenFlagInvite {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DateCheckin {
  id: string;
  inviteMessageId: string;
  userA: string;
  userB: string;
  acceptedAt: string;
  responseA: CheckinResponse | null;
  responseB: CheckinResponse | null;
  mutualNotified: boolean;
  createdAt: string;
}

const DATA = join(process.cwd(), 'server', 'data');
const EXIT_PATH = join(DATA, 'account-exit-reasons.json');
const INVITE_PATH = join(DATA, 'green-flag-invites.json');
const FLAG_PATH = join(DATA, 'green-flags.json');
const CHECKIN_PATH = join(DATA, 'date-checkins.json');

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function newId(): string {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

export async function recordExitReason(reason: ExitReason): Promise<void> {
  const row = { id: newId(), reason, createdAt: new Date().toISOString() };
  if (usePostgres()) {
    await query('INSERT INTO account_exit_reasons (id, reason, created_at) VALUES ($1,$2,$3)', [
      row.id,
      row.reason,
      row.createdAt,
    ]);
    return;
  }
  const rows = await readJson<typeof row>(EXIT_PATH);
  rows.push(row);
  await writeJsonFile(EXIT_PATH, rows);
}

export async function createGreenFlagInvite(userId: string): Promise<GreenFlagInvite> {
  const invite: GreenFlagInvite = {
    token: randomBytes(16).toString('hex'),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  };
  if (usePostgres()) {
    await query(
      'INSERT INTO green_flag_invites (token, user_id, created_at, expires_at) VALUES ($1,$2,$3,$4)',
      [invite.token, invite.userId, invite.createdAt, invite.expiresAt]
    );
    return invite;
  }
  const rows = await readJson<GreenFlagInvite>(INVITE_PATH);
  rows.push(invite);
  await writeJsonFile(INVITE_PATH, rows);
  return invite;
}

export async function getGreenFlagInvite(token: string): Promise<GreenFlagInvite | null> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM green_flag_invites WHERE token = $1', [token]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      token: String(row.token),
      userId: String(row.user_id),
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
    };
  }
  const rows = await readJson<GreenFlagInvite>(INVITE_PATH);
  return rows.find((r) => r.token === token) || null;
}

export async function listGreenFlags(userId: string): Promise<GreenFlag[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM green_flags WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8', [userId]);
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      friendName: String(row.friend_name),
      note: String(row.note),
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  const rows = await readJson<GreenFlag>(FLAG_PATH);
  return rows.filter((r) => r.userId === userId).slice(-8).reverse();
}

export async function addGreenFlag(input: { userId: string; friendName: string; note: string }): Promise<GreenFlag> {
  const flag: GreenFlag = {
    id: newId(),
    userId: input.userId,
    friendName: input.friendName.slice(0, 40),
    note: input.note.slice(0, 160),
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      'INSERT INTO green_flags (id, user_id, friend_name, note, created_at) VALUES ($1,$2,$3,$4,$5)',
      [flag.id, flag.userId, flag.friendName, flag.note, flag.createdAt]
    );
    return flag;
  }
  const rows = await readJson<GreenFlag>(FLAG_PATH);
  rows.push(flag);
  await writeJsonFile(FLAG_PATH, rows);
  return flag;
}

function mapCheckin(row: any): DateCheckin {
  return {
    id: String(row.id),
    inviteMessageId: String(row.invite_message_id || row.inviteMessageId),
    userA: String(row.user_a || row.userA),
    userB: String(row.user_b || row.userB),
    acceptedAt: new Date(row.accepted_at || row.acceptedAt).toISOString(),
    responseA: (row.response_a || row.responseA || null) as CheckinResponse | null,
    responseB: (row.response_b || row.responseB || null) as CheckinResponse | null,
    mutualNotified: Boolean(row.mutual_notified ?? row.mutualNotified),
    createdAt: new Date(row.created_at || row.createdAt).toISOString(),
  };
}

export async function recordAcceptedDate(inviteMessageId: string, userA: string, userB: string): Promise<DateCheckin> {
  const [a, b] = [userA, userB].sort();
  const row: DateCheckin = {
    id: newId(),
    inviteMessageId,
    userA: a,
    userB: b,
    acceptedAt: new Date().toISOString(),
    responseA: null,
    responseB: null,
    mutualNotified: false,
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO date_checkins (id, invite_message_id, user_a, user_b, accepted_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (invite_message_id) DO NOTHING`,
      [row.id, row.inviteMessageId, row.userA, row.userB, row.acceptedAt, row.createdAt]
    );
    return row;
  }
  const rows = await readJson<DateCheckin>(CHECKIN_PATH);
  if (!rows.some((r) => r.inviteMessageId === inviteMessageId)) {
    rows.push(row);
    await writeJsonFile(CHECKIN_PATH, rows);
  }
  return row;
}

export async function listDueCheckins(userId: string): Promise<DateCheckin[]> {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  if (usePostgres()) {
    const res = await query(
      `SELECT * FROM date_checkins
       WHERE (user_a = $1 OR user_b = $1) AND accepted_at <= $2`,
      [userId, new Date(cutoff).toISOString()]
    );
    return res.rows.map(mapCheckin).filter((row) => {
      const mine = row.userA === userId ? row.responseA : row.responseB;
      return !mine;
    });
  }
  const rows = await readJson<DateCheckin>(CHECKIN_PATH);
  return rows.filter((row) => {
    if (row.userA !== userId && row.userB !== userId) return false;
    if (new Date(row.acceptedAt).getTime() > cutoff) return false;
    const mine = row.userA === userId ? row.responseA : row.responseB;
    return !mine;
  });
}

export async function saveCheckinResponse(
  checkinId: string,
  userId: string,
  response: CheckinResponse
): Promise<DateCheckin | null> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM date_checkins WHERE id = $1', [checkinId]);
    if (!res.rows[0]) return null;
    const current = mapCheckin(res.rows[0]);
    if (current.userA !== userId && current.userB !== userId) return null;
    const next = {
      ...current,
      responseA: current.userA === userId ? response : current.responseA,
      responseB: current.userB === userId ? response : current.responseB,
    };
    const mutual = next.responseA === 'yes' && next.responseB === 'yes';
    await query(
      `UPDATE date_checkins SET response_a = $2, response_b = $3, mutual_notified = $4 WHERE id = $1`,
      [checkinId, next.responseA, next.responseB, mutual || next.mutualNotified]
    );
    return { ...next, mutualNotified: mutual || next.mutualNotified };
  }
  const rows = await readJson<DateCheckin>(CHECKIN_PATH);
  const idx = rows.findIndex((r) => r.id === checkinId);
  if (idx < 0) return null;
  const current = rows[idx];
  if (current.userA !== userId && current.userB !== userId) return null;
  const next = {
    ...current,
    responseA: current.userA === userId ? response : current.responseA,
    responseB: current.userB === userId ? response : current.responseB,
  };
  next.mutualNotified = next.mutualNotified || (next.responseA === 'yes' && next.responseB === 'yes');
  rows[idx] = next;
  await writeJsonFile(CHECKIN_PATH, rows);
  return next;
}

export async function deleteProductExtrasForUser(userId: string): Promise<void> {
  if (usePostgres()) {
    await query('DELETE FROM green_flag_invites WHERE user_id = $1', [userId]);
    await query('DELETE FROM green_flags WHERE user_id = $1', [userId]);
    await query('DELETE FROM date_checkins WHERE user_a = $1 OR user_b = $1', [userId]);
    return;
  }
  const invites = (await readJson<GreenFlagInvite>(INVITE_PATH)).filter((r) => r.userId !== userId);
  const flags = (await readJson<GreenFlag>(FLAG_PATH)).filter((r) => r.userId !== userId);
  const checkins = (await readJson<DateCheckin>(CHECKIN_PATH)).filter((r) => r.userA !== userId && r.userB !== userId);
  await writeJsonFile(INVITE_PATH, invites);
  await writeJsonFile(FLAG_PATH, flags);
  await writeJsonFile(CHECKIN_PATH, checkins);
}
