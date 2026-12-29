import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getUserById, updateUserProfile } from './user.js';

export const REFERRAL_BOOST_MS = 72 * 60 * 60 * 1000;

export interface ReferralCode {
  code: string;
  ownerUserId: string;
  createdAt: string;
}

export interface ReferralRedemption {
  id: string;
  code: string;
  referrerId: string;
  refereeId: string;
  boostUntil: string;
  createdAt: string;
}

const CODES_PATH = join(process.cwd(), 'server', 'data', 'referrals.json');
const REDEEM_PATH = join(process.cwd(), 'server', 'data', 'referral-redemptions.json');

function makeCode(userId: string): string {
  const tail = String(userId).replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || 'LOVE';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `HU${tail}${rand}`;
}

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const raw = await readFile(path, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getOrCreateReferralCode(userId: string): Promise<ReferralCode> {
  if (usePostgres()) {
    try {
      const existing = await query<{ code: string; owner_user_id: string; created_at: Date }>(
        'SELECT * FROM referrals WHERE owner_user_id = $1 LIMIT 1',
        [userId]
      );
      if (existing.rows[0]) {
        return {
          code: existing.rows[0].code,
          ownerUserId: existing.rows[0].owner_user_id,
          createdAt: new Date(existing.rows[0].created_at).toISOString(),
        };
      }
      const code = makeCode(userId);
      await query('INSERT INTO referrals (code, owner_user_id) VALUES ($1, $2)', [code, userId]);
      return { code, ownerUserId: userId, createdAt: new Date().toISOString() };
    } catch {
      /* JSON fallback */
    }
  }
  const codes = await readJson<ReferralCode>(CODES_PATH);
  const found = codes.find((c) => c.ownerUserId === userId);
  if (found) return found;
  const created: ReferralCode = { code: makeCode(userId), ownerUserId: userId, createdAt: new Date().toISOString() };
  codes.push(created);
  await writeJsonFile(CODES_PATH, codes);
  return created;
}

async function findCode(code: string): Promise<ReferralCode | null> {
  const normalized = code.trim().toUpperCase();
  if (usePostgres()) {
    try {
      const res = await query<{ code: string; owner_user_id: string; created_at: Date }>(
        'SELECT * FROM referrals WHERE code = $1',
        [normalized]
      );
      if (res.rows[0]) {
        return {
          code: res.rows[0].code,
          ownerUserId: res.rows[0].owner_user_id,
          createdAt: new Date(res.rows[0].created_at).toISOString(),
        };
      }
      return null;
    } catch {
      /* JSON fallback */
    }
  }
  const codes = await readJson<ReferralCode>(CODES_PATH);
  return codes.find((c) => c.code === normalized) || null;
}

async function alreadyRedeemed(refereeId: string): Promise<boolean> {
  if (usePostgres()) {
    try {
      const res = await query('SELECT id FROM referral_redemptions WHERE referee_id = $1', [refereeId]);
      return res.rows.length > 0;
    } catch {
      /* JSON fallback */
    }
  }
  const rows = await readJson<ReferralRedemption>(REDEEM_PATH);
  return rows.some((r) => r.refereeId === refereeId);
}

async function saveRedemption(row: ReferralRedemption): Promise<void> {
  if (usePostgres()) {
    try {
      await query(
        'INSERT INTO referral_redemptions (id, code, referrer_id, referee_id, boost_until) VALUES ($1,$2,$3,$4,$5)',
        [row.id, row.code, row.referrerId, row.refereeId, row.boostUntil]
      );
      return;
    } catch {
      /* JSON fallback */
    }
  }
  const rows = await readJson<ReferralRedemption>(REDEEM_PATH);
  rows.push(row);
  await writeJsonFile(REDEEM_PATH, rows);
}

export async function redeemReferralCode(refereeId: string, code: string): Promise<{
  boostUntil: string;
  referrerId: string;
}> {
  const found = await findCode(code);
  if (!found) throw new Error('That referral code was not found.');
  if (found.ownerUserId === refereeId) throw new Error('You cannot redeem your own code.');
  if (await alreadyRedeemed(refereeId)) throw new Error('You already used a referral code.');

  const boostUntil = new Date(Date.now() + REFERRAL_BOOST_MS).toISOString();
  await saveRedemption({
    id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    code: found.code,
    referrerId: found.ownerUserId,
    refereeId,
    boostUntil,
    createdAt: new Date().toISOString(),
  });

  await updateUserProfile(refereeId, {
    referredBy: found.ownerUserId,
    visibilityBoostUntil: boostUntil,
  });
  const referrer = await getUserById(found.ownerUserId);
  if (referrer) {
    await updateUserProfile(found.ownerUserId, { visibilityBoostUntil: boostUntil });
  }
  return { boostUntil, referrerId: found.ownerUserId };
}

export function boostIsActive(until?: string | null): boolean {
  if (!until) return false;
  const t = new Date(until).getTime();
  return Number.isFinite(t) && t > Date.now();
}
