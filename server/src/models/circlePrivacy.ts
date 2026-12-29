import { createHash } from 'crypto';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById, getUserByUsername, type User } from './user.js';

export type CirclePerson = {
  id: string;
  name?: string;
  username?: string;
  phoneNumber?: string | null;
  closeFriendIds?: string[] | null;
  hideFromMyCircle?: boolean;
  blockedUsers?: string[];
  nearbyHintsEnabled?: boolean;
  isPaused?: boolean;
  location?: User['location'];
  city?: string | null;
  interests?: string[] | null;
  relationshipIntent?: User['relationshipIntent'];
  smoking?: User['smoking'];
  hasKids?: User['hasKids'];
  lifeChapters?: string[];
  connectionMode?: User['connectionMode'];
  growthGoals?: string[];
  growthCanHelp?: string[];
  growthNeedsHelp?: string[];
  profilePicture?: string | null;
};

export type OverlapDecision = 'hide' | 'continue';

export interface InnerCircleLink {
  userId: string;
  friendUserId: string;
  createdAt: string;
}

export interface InteractionRow {
  userA: string;
  userB: string;
  kind: string;
  createdAt: string;
}

export interface HashedContactRow {
  userId: string;
  phoneHash: string;
  createdAt: string;
}

export interface OverlapDecisionRow {
  viewerId: string;
  targetId: string;
  decision: OverlapDecision;
  createdAt: string;
}

const CONTACTS_PATH = join(process.cwd(), 'server', 'data', 'hashed-contacts.json');
const CIRCLE_PATH = join(process.cwd(), 'server', 'data', 'inner-circle.json');
const HISTORY_PATH = join(process.cwd(), 'server', 'data', 'interaction-history.json');
const DECISION_PATH = join(process.cwd(), 'server', 'data', 'circle-overlap-decisions.json');

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizePhoneDigits(value: string): string {
  return String(value || '').replace(/\D/g, '');
}

export function hashPhoneNumber(value: string): string {
  const digits = normalizePhoneDigits(value);
  return createHash('sha256').update(digits).digest('hex');
}

function pairKey(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function saveHashedContacts(userId: string, hashes: string[]): Promise<number> {
  const clean = [...new Set(hashes.map((h) => String(h || '').toLowerCase()).filter((h) => /^[a-f0-9]{64}$/.test(h)))].slice(0, 2000);
  const createdAt = new Date().toISOString();
  if (usePostgres()) {
    await query('DELETE FROM hashed_contacts WHERE user_id = $1', [userId]);
    for (const phoneHash of clean) {
      await query(
        'INSERT INTO hashed_contacts (user_id, phone_hash, created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [userId, phoneHash, createdAt]
      );
    }
    return clean.length;
  }
  const rows = (await readJson<HashedContactRow>(CONTACTS_PATH)).filter((row) => row.userId !== userId);
  for (const phoneHash of clean) rows.push({ userId, phoneHash, createdAt });
  await writeJsonFile(CONTACTS_PATH, rows);
  return clean.length;
}

export async function listHashedContacts(userId: string): Promise<string[]> {
  if (usePostgres()) {
    const res = await query<{ phone_hash: string }>('SELECT phone_hash FROM hashed_contacts WHERE user_id = $1', [userId]);
    return res.rows.map((row) => row.phone_hash);
  }
  return (await readJson<HashedContactRow>(CONTACTS_PATH)).filter((row) => row.userId === userId).map((row) => row.phoneHash);
}

export async function usersShareHashedContact(a: CirclePerson, b: CirclePerson): Promise<boolean> {
  const aHashes = new Set(await listHashedContacts(String(a.id)));
  if (b.phoneNumber) aHashes.has(hashPhoneNumber(b.phoneNumber));
  const bHash = b.phoneNumber ? hashPhoneNumber(b.phoneNumber) : '';
  if (bHash && aHashes.has(bHash)) return true;
  const bHashes = new Set(await listHashedContacts(String(b.id)));
  const aHash = a.phoneNumber ? hashPhoneNumber(a.phoneNumber) : '';
  return Boolean(aHash && bHashes.has(aHash));
}

export async function listInnerCircle(userId: string): Promise<InnerCircleLink[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM inner_circle_links WHERE user_id = $1 ORDER BY created_at ASC', [userId]);
    return res.rows.map((row: any) => ({
      userId: String(row.user_id),
      friendUserId: String(row.friend_user_id),
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return (await readJson<InnerCircleLink>(CIRCLE_PATH)).filter((row) => row.userId === userId);
}

export async function addInnerCircleFriend(userId: string, usernameOrId: string): Promise<InnerCircleLink> {
  const current = await listInnerCircle(userId);
  if (current.length >= 5) throw new Error('Inner Circle holds up to 5 trusted friends.');
  const friend = (await getUserByUsername(usernameOrId)) || (await getUserById(usernameOrId));
  if (!friend || String(friend.id) === userId) throw new Error('Friend not found');
  if (current.some((row) => row.friendUserId === String(friend.id))) {
    return current.find((row) => row.friendUserId === String(friend.id))!;
  }
  const row: InnerCircleLink = { userId, friendUserId: String(friend.id), createdAt: new Date().toISOString() };
  if (usePostgres()) {
    await query(
      'INSERT INTO inner_circle_links (user_id, friend_user_id, created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
      [row.userId, row.friendUserId, row.createdAt]
    );
    return row;
  }
  const rows = await readJson<InnerCircleLink>(CIRCLE_PATH);
  rows.push(row);
  await writeJsonFile(CIRCLE_PATH, rows);
  return row;
}

export async function removeInnerCircleFriend(userId: string, friendUserId: string): Promise<void> {
  if (usePostgres()) {
    await query('DELETE FROM inner_circle_links WHERE user_id = $1 AND friend_user_id = $2', [userId, friendUserId]);
    return;
  }
  await writeJsonFile(
    CIRCLE_PATH,
    (await readJson<InnerCircleLink>(CIRCLE_PATH)).filter((row) => !(row.userId === userId && row.friendUserId === friendUserId))
  );
}

export async function recordInteraction(userId: string, otherId: string, kind: string): Promise<void> {
  if (!userId || !otherId || userId === otherId) return;
  const [userA, userB] = pairKey(String(userId), String(otherId));
  const createdAt = new Date().toISOString();
  if (usePostgres()) {
    await query(
      `INSERT INTO interaction_history (user_a, user_b, kind, created_at) VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_a, user_b, kind) DO NOTHING`,
      [userA, userB, kind, createdAt]
    );
    return;
  }
  const rows = await readJson<InteractionRow>(HISTORY_PATH);
  if (!rows.some((row) => row.userA === userA && row.userB === userB && row.kind === kind)) {
    rows.push({ userA, userB, kind, createdAt });
    await writeJsonFile(HISTORY_PATH, rows);
  }
}

export async function hadInteraction(userId: string, otherId: string): Promise<boolean> {
  const [userA, userB] = pairKey(String(userId), String(otherId));
  if (usePostgres()) {
    const res = await query('SELECT 1 FROM interaction_history WHERE user_a = $1 AND user_b = $2 LIMIT 1', [userA, userB]);
    return res.rows.length > 0;
  }
  return (await readJson<InteractionRow>(HISTORY_PATH)).some((row) => row.userA === userA && row.userB === userB);
}

async function circleIdsFor(user: CirclePerson): Promise<Set<string>> {
  const ids = new Set<string>([...(user.closeFriendIds || []).map(String)]);
  for (const link of await listInnerCircle(String(user.id))) ids.add(link.friendUserId);
  return ids;
}

export async function isInMyCircle(owner: CirclePerson, other: CirclePerson): Promise<boolean> {
  const circle = await circleIdsFor(owner);
  if (circle.has(String(other.id))) return true;
  return usersShareHashedContact(owner, other);
}

export async function getOverlapDecision(viewerId: string, targetId: string): Promise<OverlapDecision | null> {
  if (usePostgres()) {
    const res = await query<{ decision: OverlapDecision }>(
      'SELECT decision FROM circle_overlap_decisions WHERE viewer_id = $1 AND target_id = $2',
      [viewerId, targetId]
    );
    return res.rows[0]?.decision || null;
  }
  return (
    (await readJson<OverlapDecisionRow>(DECISION_PATH)).find((row) => row.viewerId === viewerId && row.targetId === targetId)
      ?.decision || null
  );
}

export async function saveOverlapDecision(viewerId: string, targetId: string, decision: OverlapDecision): Promise<void> {
  const createdAt = new Date().toISOString();
  if (usePostgres()) {
    await query(
      `INSERT INTO circle_overlap_decisions (viewer_id, target_id, decision, created_at) VALUES ($1,$2,$3,$4)
       ON CONFLICT (viewer_id, target_id) DO UPDATE SET decision = EXCLUDED.decision, created_at = EXCLUDED.created_at`,
      [viewerId, targetId, decision, createdAt]
    );
    return;
  }
  const rows = (await readJson<OverlapDecisionRow>(DECISION_PATH)).filter(
    (row) => !(row.viewerId === viewerId && row.targetId === targetId)
  );
  rows.push({ viewerId, targetId, decision, createdAt });
  await writeJsonFile(DECISION_PATH, rows);
}

export async function detectCircleOverlap(viewer: CirclePerson, candidate: CirclePerson): Promise<boolean> {
  const candidateCircle = await circleIdsFor(candidate);
  const viewerCircle = await circleIdsFor(viewer);
  const users = await getAllUsers();
  for (const other of users) {
    const otherId = String(other.id);
    if (otherId === String(viewer.id) || otherId === String(candidate.id)) continue;
    const linkedToCandidate = candidateCircle.has(otherId) || (await usersShareHashedContact(candidate, other));
    const linkedToViewer = viewerCircle.has(otherId);
    if (!linkedToCandidate && !linkedToViewer) continue;
    if (linkedToCandidate && (await hadInteraction(String(viewer.id), otherId))) return true;
    if (linkedToViewer && (await hadInteraction(String(candidate.id), otherId))) return true;
  }
  return false;
}

export async function shouldHideFromDiscovery(viewer: CirclePerson, candidate: CirclePerson): Promise<boolean> {
  if (viewer.hideFromMyCircle && (await isInMyCircle(viewer, candidate))) return true;
  if (candidate.hideFromMyCircle && (await isInMyCircle(candidate, viewer))) return true;
  const decision = await getOverlapDecision(String(viewer.id), String(candidate.id));
  if (decision === 'hide') return true;
  return false;
}

export async function shouldDeprioritize(viewer: CirclePerson, candidate: CirclePerson): Promise<boolean> {
  const decision = await getOverlapDecision(String(viewer.id), String(candidate.id));
  if (decision === 'continue') return false;
  return detectCircleOverlap(viewer, candidate);
}

export async function overlapPromptFor(viewerId: string, targetId: string) {
  const viewer = await getUserById(viewerId);
  const target = await getUserById(targetId);
  if (!viewer || !target) return null;
  const decision = await getOverlapDecision(viewerId, targetId);
  if (decision) return { needed: false, decision };
  const overlap = await detectCircleOverlap(viewer, target);
  if (!overlap) return { needed: false, decision: null };
  return {
    needed: true,
    decision: null,
    message:
      'Heads up: You share a close social connection with someone you previously connected with on the app. Would you still like to connect with this person, or keep your circles separate?',
  };
}
