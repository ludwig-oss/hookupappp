import { access, readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../../db/index.js';
import { writeJsonFile } from '../../utils/writeJsonFile.js';
import type { LookingForGender, RadarGender, RadarProfile } from './types.js';

const PATH_CANDIDATES = [
  join(process.cwd(), 'data', 'radar-profiles.json'),
  join(process.cwd(), 'server', 'data', 'radar-profiles.json'),
];

export function emptyRadarProfile(userId: string): RadarProfile {
  return {
    userId,
    optedIn: false,
    ghostMode: false,
    gender: '',
    lookingForGender: 'anyone',
    heightCm: null,
    hairColor: '',
    bodyType: '',
    lookingHeightMin: null,
    lookingHeightMax: null,
    lookingHairColors: [],
    lookingBodyTypes: [],
    lat: null,
    lon: null,
    locationUpdatedAt: null,
    updatedAt: new Date().toISOString(),
  };
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function asGender(value: unknown): RadarGender {
  const raw = String(value || '').toLowerCase();
  if (raw === 'male' || raw === 'female' || raw === 'other') return raw;
  return '';
}

function asLooking(value: unknown): LookingForGender {
  const raw = String(value || '').toLowerCase();
  if (raw === 'male' || raw === 'female') return raw;
  return 'anyone';
}

function asInt(value: unknown): number | null {
  const num = Number(value);
  return Number.isFinite(num) ? Math.round(num) : null;
}

function fromRow(row: Record<string, unknown>): RadarProfile {
  return {
    userId: String(row.user_id || row.userId || ''),
    optedIn: Boolean(row.opted_in ?? row.optedIn),
    ghostMode: Boolean(row.ghost_mode ?? row.ghostMode),
    gender: asGender(row.gender),
    lookingForGender: asLooking(row.looking_for_gender ?? row.lookingForGender),
    heightCm: asInt(row.height_cm ?? row.heightCm),
    hairColor: String(row.hair_color ?? row.hairColor ?? ''),
    bodyType: String(row.body_type ?? row.bodyType ?? ''),
    lookingHeightMin: asInt(row.looking_height_min ?? row.lookingHeightMin),
    lookingHeightMax: asInt(row.looking_height_max ?? row.lookingHeightMax),
    lookingHairColors: asStringArray(row.looking_hair_colors ?? row.lookingHairColors),
    lookingBodyTypes: asStringArray(row.looking_body_types ?? row.lookingBodyTypes),
    lat: row.lat == null || row.lat === '' ? null : Number(row.lat),
    lon: row.lon == null || row.lon === '' ? null : Number(row.lon),
    locationUpdatedAt: toIso(row.location_updated_at ?? row.locationUpdatedAt),
    updatedAt: toIso(row.updated_at ?? row.updatedAt) || new Date().toISOString(),
  };
}

async function storePath(): Promise<string> {
  for (const path of PATH_CANDIDATES) {
    try {
      await access(path);
      return path;
    } catch {
      /* next */
    }
  }
  const cwd = process.cwd().replace(/\\/g, '/');
  return cwd.endsWith('/server') ? PATH_CANDIDATES[0] : PATH_CANDIDATES[1];
}

async function readJson(): Promise<RadarProfile[]> {
  try {
    const parsed = JSON.parse(await readFile(await storePath(), 'utf8')) as { profiles?: RadarProfile[] };
    return Array.isArray(parsed.profiles) ? parsed.profiles.map((row) => fromRow(row as unknown as Record<string, unknown>)) : [];
  } catch {
    return [];
  }
}

async function writeJson(profiles: RadarProfile[]): Promise<void> {
  await writeJsonFile(await storePath(), { profiles });
}

export async function getRadarProfile(userId: string): Promise<RadarProfile> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM radar_profiles WHERE user_id = $1', [userId]);
    return res.rows[0] ? fromRow(res.rows[0] as Record<string, unknown>) : emptyRadarProfile(userId);
  }
  return (await readJson()).find((row) => row.userId === userId) || emptyRadarProfile(userId);
}

export async function listDiscoverableRadarProfiles(): Promise<RadarProfile[]> {
  if (usePostgres()) {
    const res = await query(
      'SELECT * FROM radar_profiles WHERE opted_in = TRUE AND ghost_mode = FALSE AND lat IS NOT NULL AND lon IS NOT NULL'
    );
    return res.rows.map((row) => fromRow(row as Record<string, unknown>));
  }
  return (await readJson()).filter((row) => row.optedIn && !row.ghostMode && row.lat != null && row.lon != null);
}

export async function saveRadarProfile(profile: RadarProfile): Promise<RadarProfile> {
  const next = { ...profile, updatedAt: new Date().toISOString() };
  if (usePostgres()) {
    await query(
      `INSERT INTO radar_profiles (
        user_id, opted_in, ghost_mode, gender, looking_for_gender, height_cm, hair_color, body_type,
        looking_height_min, looking_height_max, looking_hair_colors, looking_body_types,
        lat, lon, location_updated_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13,$14,$15,NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        opted_in = EXCLUDED.opted_in,
        ghost_mode = EXCLUDED.ghost_mode,
        gender = EXCLUDED.gender,
        looking_for_gender = EXCLUDED.looking_for_gender,
        height_cm = EXCLUDED.height_cm,
        hair_color = EXCLUDED.hair_color,
        body_type = EXCLUDED.body_type,
        looking_height_min = EXCLUDED.looking_height_min,
        looking_height_max = EXCLUDED.looking_height_max,
        looking_hair_colors = EXCLUDED.looking_hair_colors,
        looking_body_types = EXCLUDED.looking_body_types,
        lat = EXCLUDED.lat,
        lon = EXCLUDED.lon,
        location_updated_at = EXCLUDED.location_updated_at,
        updated_at = NOW()`,
      [
        next.userId,
        next.optedIn,
        next.ghostMode,
        next.gender,
        next.lookingForGender,
        next.heightCm,
        next.hairColor,
        next.bodyType,
        next.lookingHeightMin,
        next.lookingHeightMax,
        JSON.stringify(next.lookingHairColors),
        JSON.stringify(next.lookingBodyTypes),
        next.lat,
        next.lon,
        next.locationUpdatedAt,
      ]
    );
    return next;
  }
  const rows = await readJson();
  const index = rows.findIndex((row) => row.userId === next.userId);
  if (index >= 0) rows[index] = next;
  else rows.push(next);
  await writeJson(rows);
  return next;
}

export async function deleteRadarProfile(userId: string): Promise<void> {
  if (usePostgres()) {
    await query('DELETE FROM radar_profiles WHERE user_id = $1', [userId]);
    return;
  }
  await writeJson((await readJson()).filter((row) => row.userId !== userId));
}
