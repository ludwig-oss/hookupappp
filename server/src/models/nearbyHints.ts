import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById } from './user.js';
import type { CirclePerson } from './circlePrivacy.js';
import { calculateDistance } from './walkMatchUtils.js';
import { shouldHideFromDiscovery } from './circlePrivacy.js';
import { sendPushToUser } from '../realtime/push.js';
import { recordInteraction } from './circlePrivacy.js';
import { ensureMatchConversation } from './chat.js';

export interface NearbyHint {
  hintId: string;
  matchPercent: number;
  sharedInterest: string | null;
  message: string;
  zoneKey: string;
}

export interface VibeWave {
  id: string;
  fromUserId: string;
  toUserId: string;
  zoneKey: string;
  status: 'sent' | 'mutual';
  createdAt: string;
}

const HINT_PATH = join(process.cwd(), 'server', 'data', 'nearby-hints.json');
const WAVE_PATH = join(process.cwd(), 'server', 'data', 'vibe-waves.json');
const ZONE_METERS = 900;

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function fuzzyZoneKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)}:${lon.toFixed(2)}`;
}

function sharedInterest(a: CirclePerson, b: CirclePerson): string | null {
  const mine = new Set((a.interests || []).map((item) => item.toLowerCase()));
  return (b.interests || []).find((item) => mine.has(item.toLowerCase())) || null;
}

export function vibeMatchPercent(viewer: CirclePerson, candidate: CirclePerson): number {
  let score = 0;
  let total = 0;
  total += 30;
  if (viewer.relationshipIntent && candidate.relationshipIntent) {
    if (viewer.relationshipIntent === candidate.relationshipIntent) score += 30;
  } else {
    score += 12;
  }
  total += 40;
  const mine = new Set((viewer.interests || []).map((item) => item.toLowerCase()));
  const overlap = (candidate.interests || []).filter((item) => mine.has(item.toLowerCase())).length;
  score += Math.min(40, overlap * 10);
  total += 15;
  if (!viewer.smoking || !candidate.smoking || viewer.smoking === candidate.smoking) score += 8;
  if (!viewer.hasKids || !candidate.hasKids || viewer.hasKids === candidate.hasKids) score += 7;
  total += 15;
  if (viewer.city && candidate.city && viewer.city.toLowerCase() === candidate.city.toLowerCase()) score += 10;
  const chapters = new Set((viewer.lifeChapters || []).map(String));
  if ((candidate.lifeChapters || []).some((chapter) => chapters.has(String(chapter)))) score += 5;
  return Math.max(0, Math.min(99, Math.round((score / total) * 100)));
}

function sameFuzzyZone(viewer: CirclePerson, candidate: CirclePerson): boolean {
  if (viewer.location && candidate.location) {
    const meters = calculateDistance(viewer.location.lat, viewer.location.lon, candidate.location.lat, candidate.location.lon);
    if (meters <= ZONE_METERS) return true;
    if (fuzzyZoneKey(viewer.location.lat, viewer.location.lon) === fuzzyZoneKey(candidate.location.lat, candidate.location.lon)) {
      return true;
    }
  }
  return Boolean(viewer.city && candidate.city && viewer.city.toLowerCase() === candidate.city.toLowerCase());
}

async function saveHint(userId: string, hint: NearbyHint): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO nearby_hint_state (user_id, hint_id, match_percent, shared_interest, zone_key, created_at)
       VALUES ($1,$2,$3,$4,$5,NOW())
       ON CONFLICT (user_id) DO UPDATE SET hint_id = EXCLUDED.hint_id, match_percent = EXCLUDED.match_percent,
         shared_interest = EXCLUDED.shared_interest, zone_key = EXCLUDED.zone_key, created_at = NOW()`,
      [userId, hint.hintId, hint.matchPercent, hint.sharedInterest, hint.zoneKey]
    );
    return;
  }
  const rows = (await readJson<NearbyHint & { userId: string }>(HINT_PATH)).filter((row) => row.userId !== userId);
  rows.push({ ...hint, userId });
  await writeJsonFile(HINT_PATH, rows);
}

export async function currentHint(userId: string): Promise<NearbyHint | null> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM nearby_hint_state WHERE user_id = $1', [userId]);
    const row = res.rows[0];
    if (!row) return null;
    const sharedInterest = row.shared_interest || null;
    return {
      hintId: String(row.hint_id),
      matchPercent: Number(row.match_percent),
      sharedInterest,
      zoneKey: String(row.zone_key),
      message: hintMessage(Number(row.match_percent), sharedInterest),
    };
  }
  const row = (await readJson<NearbyHint & { userId: string }>(HINT_PATH)).find((item) => item.userId === userId);
  return row || null;
}

function hintMessage(percent: number, interest: string | null): string {
  if (interest) return `Someone who matches ${percent}% of your vibe and loves ${interest} is nearby right now!`;
  return `Someone who matches ${percent}% of your vibe is nearby right now!`;
}

export async function refreshNearbyHint(userId: string): Promise<NearbyHint | null> {
  const viewer = await getUserById(userId);
  if (!viewer?.nearbyHintsEnabled || !viewer.location) return null;
  const users = await getAllUsers();
  let best: { percent: number; interest: string | null } | null = null;
  for (const candidate of users) {
    if (String(candidate.id) === String(userId)) continue;
    if (!candidate.nearbyHintsEnabled || candidate.isPaused) continue;
    if ((viewer.blockedUsers || []).includes(String(candidate.id))) continue;
    if (await shouldHideFromDiscovery(viewer, candidate)) continue;
    if (!sameFuzzyZone(viewer, candidate)) continue;
    const percent = vibeMatchPercent(viewer, candidate);
    if (percent < 75) continue;
    const interest = sharedInterest(viewer, candidate);
    if (!best || percent > best.percent) best = { percent, interest };
  }
  if (!best) return null;
  const zoneKey = fuzzyZoneKey(viewer.location.lat, viewer.location.lon);
  const hint: NearbyHint = {
    hintId: `${userId}:${zoneKey}:${best.percent}`,
    matchPercent: best.percent,
    sharedInterest: best.interest,
    zoneKey,
    message: hintMessage(best.percent, best.interest),
  };
  await saveHint(userId, hint);
  void sendPushToUser(userId, {
    title: 'Your Type Is Nearby',
    body: hint.message,
    data: { type: 'nearby_hint' },
  }).catch(() => undefined);
  return hint;
}

async function listWaves(): Promise<VibeWave[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM vibe_waves ORDER BY created_at DESC');
    return res.rows.map((row: any) => ({
      id: String(row.id),
      fromUserId: String(row.from_user_id),
      toUserId: String(row.to_user_id),
      zoneKey: String(row.zone_key),
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return readJson<VibeWave>(WAVE_PATH);
}

async function saveWave(wave: VibeWave): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO vibe_waves (id, from_user_id, to_user_id, zone_key, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status`,
      [wave.id, wave.fromUserId, wave.toUserId, wave.zoneKey, wave.status, wave.createdAt]
    );
    return;
  }
  const rows = await readJson<VibeWave>(WAVE_PATH);
  const idx = rows.findIndex((row) => row.id === wave.id);
  if (idx >= 0) rows[idx] = wave;
  else rows.push(wave);
  await writeJsonFile(WAVE_PATH, rows);
}

export async function sendVibeWave(fromUserId: string): Promise<{ waved: number; mutual: Array<{ id: string; name: string; username: string; profilePicture: string | null }> }> {
  const viewer = await getUserById(fromUserId);
  if (!viewer?.nearbyHintsEnabled || !viewer.location) throw new Error('Turn on Nearby Hints and share a fuzzy zone first.');
  const zoneKey = fuzzyZoneKey(viewer.location.lat, viewer.location.lon);
  const users = await getAllUsers();
  const existing = await listWaves();
  let waved = 0;
  const mutual = [];
  for (const candidate of users) {
    if (String(candidate.id) === fromUserId) continue;
    if (!candidate.nearbyHintsEnabled || candidate.isPaused) continue;
    if (!sameFuzzyZone(viewer, candidate)) continue;
    if (vibeMatchPercent(viewer, candidate) < 75) continue;
    if (await shouldHideFromDiscovery(viewer, candidate)) continue;
    const already = existing.find((row) => row.fromUserId === fromUserId && row.toUserId === String(candidate.id) && row.zoneKey === zoneKey);
    if (!already) {
      await saveWave({
        id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
        fromUserId,
        toUserId: String(candidate.id),
        zoneKey,
        status: 'sent',
        createdAt: new Date().toISOString(),
      });
      waved += 1;
    }
    const latest = await listWaves();
    const reverse = latest.find((row) => row.fromUserId === String(candidate.id) && row.toUserId === fromUserId);
    if (reverse) {
      reverse.status = 'mutual';
      await saveWave(reverse);
      await recordInteraction(fromUserId, String(candidate.id), 'vibe_wave');
      await ensureMatchConversation(fromUserId, String(candidate.id), 'You both sent a Vibe Wave. 15-Minute Coffee / Quick Hello Nearby?').catch(() => undefined);
      mutual.push({
        id: candidate.id,
        name: candidate.name,
        username: candidate.username,
        profilePicture: candidate.profilePicture,
      });
    }
  }
  return { waved, mutual };
}

export async function listIncomingWaves(userId: string) {
  const waves = (await listWaves()).filter((row) => row.toUserId === userId);
  return waves.map((row) => ({
    id: row.id,
    status: row.status,
    anonymous: row.status !== 'mutual',
    createdAt: row.createdAt,
  }));
}

export async function listMutualWaveProfiles(userId: string) {
  const waves = (await listWaves()).filter(
    (row) => row.status === 'mutual' && (row.fromUserId === userId || row.toUserId === userId)
  );
  const out = [];
  for (const wave of waves) {
    const otherId = wave.fromUserId === userId ? wave.toUserId : wave.fromUserId;
    const other = await getUserById(otherId);
    if (!other) continue;
    out.push({
      id: other.id,
      name: other.name,
      username: other.username,
      profilePicture: other.profilePicture,
      prompt: '15-Minute Coffee / Quick Hello Nearby',
    });
  }
  return out;
}
