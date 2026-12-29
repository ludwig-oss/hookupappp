import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById } from './user.js';
import { distanceLabel } from '../utils/locationPrivacy.js';
import { calculateDistance } from './walkMatchUtils.js';

export type LiveSceneMode = 'nightlife' | 'study' | 'gym' | 'campus' | 'errands';

export interface LiveSceneStatus {
  userId: string;
  mode: LiveSceneMode;
  venueLabel: string | null;
  detail: string | null;
  musicPref: string | null;
  expiresAt: string;
  updatedAt: string;
}

const PATH = join(process.cwd(), 'server', 'data', 'live-scene.json');
const TTL_MS = 3 * 60 * 60 * 1000;
const MODES: LiveSceneMode[] = ['nightlife', 'study', 'gym', 'campus', 'errands'];

export function normalizeSceneMode(value: unknown): LiveSceneMode | null {
  return MODES.includes(value as LiveSceneMode) ? (value as LiveSceneMode) : null;
}

async function readJson(): Promise<LiveSceneStatus[]> {
  try {
    const parsed = JSON.parse(await readFile(PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isActive(row: LiveSceneStatus): boolean {
  return new Date(row.expiresAt).getTime() > Date.now();
}

export async function getLiveScene(userId: string): Promise<LiveSceneStatus | null> {
  if (usePostgres()) {
    const res = await query<{
      user_id: string;
      mode: string;
      venue_label: string | null;
      detail: string | null;
      music_pref: string | null;
      expires_at: Date | string;
      updated_at: Date | string;
    }>('SELECT * FROM live_scene_status WHERE user_id = $1', [userId]);
    const row = res.rows[0];
    if (!row) return null;
    const mapped: LiveSceneStatus = {
      userId: row.user_id,
      mode: row.mode as LiveSceneMode,
      venueLabel: row.venue_label,
      detail: row.detail,
      musicPref: row.music_pref,
      expiresAt: new Date(row.expires_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
    return isActive(mapped) ? mapped : null;
  }
  const row = (await readJson()).find((item) => item.userId === userId);
  return row && isActive(row) ? row : null;
}

export async function setLiveScene(input: {
  userId: string;
  mode: LiveSceneMode;
  venueLabel?: string | null;
  detail?: string | null;
  musicPref?: string | null;
}): Promise<LiveSceneStatus> {
  const row: LiveSceneStatus = {
    userId: input.userId,
    mode: input.mode,
    venueLabel: input.venueLabel || null,
    detail: input.detail || null,
    musicPref: input.musicPref || null,
    expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO live_scene_status (user_id, mode, venue_label, detail, music_pref, expires_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (user_id) DO UPDATE SET
         mode = EXCLUDED.mode, venue_label = EXCLUDED.venue_label, detail = EXCLUDED.detail,
         music_pref = EXCLUDED.music_pref, expires_at = EXCLUDED.expires_at, updated_at = EXCLUDED.updated_at`,
      [row.userId, row.mode, row.venueLabel, row.detail, row.musicPref, row.expiresAt, row.updatedAt]
    );
    return row;
  }
  const rows = (await readJson()).filter((item) => item.userId !== input.userId && isActive(item));
  rows.push(row);
  await writeJsonFile(PATH, rows);
  return row;
}

export async function clearLiveScene(userId: string): Promise<void> {
  if (usePostgres()) {
    await query('DELETE FROM live_scene_status WHERE user_id = $1', [userId]);
    return;
  }
  await writeJsonFile(PATH, (await readJson()).filter((item) => item.userId !== userId));
}

async function listActiveScenes(): Promise<LiveSceneStatus[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM live_scene_status WHERE expires_at > NOW()');
    return res.rows.map((row: any) => ({
      userId: String(row.user_id),
      mode: row.mode,
      venueLabel: row.venue_label,
      detail: row.detail,
      musicPref: row.music_pref,
      expiresAt: new Date(row.expires_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    }));
  }
  return (await readJson()).filter(isActive);
}

export async function listNearbyScenePeople(viewerId: string, mode?: LiveSceneMode | null) {
  const viewer = await getUserById(viewerId);
  const scenes = await listActiveScenes();
  const users = await getAllUsers();
  const byId = new Map(users.map((user) => [String(user.id), user]));
  const out = [];
  for (const scene of scenes) {
    if (scene.userId === viewerId) continue;
    if (mode && scene.mode !== mode) continue;
    const other = byId.get(scene.userId);
    if (!other || other.isPaused) continue;
    if (mode === 'campus' && !other.campusVerified) continue;
    if (viewer) {
      const { shouldHideFromDiscovery, shouldDeprioritize } = await import('./circlePrivacy.js');
      if (await shouldHideFromDiscovery(viewer, other)) continue;
      if (await shouldDeprioritize(viewer, other)) continue;
    }
    let label = 'Nearby in this scene';
    if (viewer?.location && other.location) {
      const meters = calculateDistance(viewer.location.lat, viewer.location.lon, other.location.lat, other.location.lon);
      const sameVenue = Boolean(scene.venueLabel && (await getLiveScene(viewerId))?.venueLabel === scene.venueLabel);
      label = distanceLabel(meters, sameVenue);
    }
    out.push({
      id: other.id,
      name: other.name,
      username: other.username,
      profilePicture: other.profilePicture,
      mode: scene.mode,
      venueLabel: scene.venueLabel,
      detail: scene.detail,
      musicPref: scene.musicPref,
      campusVerified: Boolean(other.campusVerified),
      distanceLabel: label,
      expiresAt: scene.expiresAt,
    });
  }
  return out;
}
