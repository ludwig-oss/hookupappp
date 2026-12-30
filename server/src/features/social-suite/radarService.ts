import { runWithSystem } from '../../db/context.js';
import { getUserById } from '../../models/user.js';
import {
  deleteRadarProfile,
  emptyRadarProfile,
  getRadarProfile,
  listDiscoverableRadarProfiles,
  saveRadarProfile,
} from './radarStore.js';
import type {
  LookingForGender,
  RadarGender,
  RadarNearbyHit,
  RadarProfile,
  RadarPublicProfile,
  RadarScanResult,
} from './types.js';

const RADIUS_M = 50;
const LOCATION_FRESH_MS = 5 * 60_000;
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function toPublic(profile: RadarProfile): RadarPublicProfile {
  const fresh =
    Boolean(profile.locationUpdatedAt) &&
    Date.now() - new Date(profile.locationUpdatedAt as string).getTime() <= LOCATION_FRESH_MS;
  return {
    optedIn: profile.optedIn,
    ghostMode: profile.ghostMode,
    gender: profile.gender,
    lookingForGender: profile.lookingForGender,
    heightCm: profile.heightCm,
    hairColor: profile.hairColor,
    bodyType: profile.bodyType,
    lookingHeightMin: profile.lookingHeightMin,
    lookingHeightMax: profile.lookingHeightMax,
    lookingHairColors: profile.lookingHairColors,
    lookingBodyTypes: profile.lookingBodyTypes,
    locationFresh: fresh,
  };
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

function asList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim().toLowerCase()).filter(Boolean))].slice(0, 12);
}

function asHeight(value: unknown): number | null {
  if (value === '' || value == null) return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(120, Math.min(230, Math.round(num)));
}

function haversineM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sinLon * sinLon;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function bearingDeg(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const y = Math.sin(toRad(bLon - aLon)) * Math.cos(toRad(bLat));
  const x =
    Math.cos(toRad(aLat)) * Math.sin(toRad(bLat)) -
    Math.sin(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.cos(toRad(bLon - aLon));
  return (Math.atan2(y, x) * 180) / Math.PI;
}

function quantizeBearing(deg: number): { bearingDeg: number; compass: string } {
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return { bearingDeg: index * 45, compass: COMPASS[index] };
}

function locationFresh(profile: RadarProfile): boolean {
  if (profile.lat == null || profile.lon == null || !profile.locationUpdatedAt) return false;
  return Date.now() - new Date(profile.locationUpdatedAt).getTime() <= LOCATION_FRESH_MS;
}

function genderFits(seeker: RadarProfile, candidate: RadarProfile): boolean {
  if (seeker.lookingForGender === 'anyone') return true;
  return candidate.gender === seeker.lookingForGender;
}

function attrsFit(seeker: RadarProfile, candidate: RadarProfile): boolean {
  if (seeker.lookingHeightMin != null && (candidate.heightCm == null || candidate.heightCm < seeker.lookingHeightMin)) {
    return false;
  }
  if (seeker.lookingHeightMax != null && (candidate.heightCm == null || candidate.heightCm > seeker.lookingHeightMax)) {
    return false;
  }
  if (seeker.lookingHairColors.length && !seeker.lookingHairColors.includes(candidate.hairColor.toLowerCase())) {
    return false;
  }
  if (seeker.lookingBodyTypes.length && !seeker.lookingBodyTypes.includes(candidate.bodyType.toLowerCase())) {
    return false;
  }
  return true;
}

function mutualMatch(a: RadarProfile, b: RadarProfile): boolean {
  return genderFits(a, b) && genderFits(b, a) && attrsFit(a, b) && attrsFit(b, a);
}

function hintFor(candidate: RadarProfile): string {
  const bits = [candidate.hairColor, candidate.bodyType].filter(Boolean);
  return bits.length ? `A mutual type match (${bits.join(', ')}) is in this 50m zone.` : 'A mutual type match is in this 50m zone.';
}

export async function readRadarProfile(userId: string): Promise<RadarPublicProfile> {
  return runWithSystem(async () => toPublic(await getRadarProfile(userId)));
}

export async function updateRadarProfile(userId: string, body: Record<string, unknown>): Promise<RadarPublicProfile> {
  return runWithSystem(async () => {
    const current = await getRadarProfile(userId);
    const user = await getUserById(userId);
    const next: RadarProfile = {
      ...current,
      optedIn: typeof body.optedIn === 'boolean' ? body.optedIn : current.optedIn,
      ghostMode: typeof body.ghostMode === 'boolean' ? body.ghostMode : current.ghostMode,
      gender: body.gender !== undefined ? asGender(body.gender) : current.gender || asGender(user?.gender),
      lookingForGender: body.lookingForGender !== undefined ? asLooking(body.lookingForGender) : current.lookingForGender,
      heightCm: body.heightCm !== undefined ? asHeight(body.heightCm) : current.heightCm,
      hairColor: body.hairColor !== undefined ? String(body.hairColor || '').trim().toLowerCase() : current.hairColor,
      bodyType: body.bodyType !== undefined ? String(body.bodyType || '').trim().toLowerCase() : current.bodyType,
      lookingHeightMin: body.lookingHeightMin !== undefined ? asHeight(body.lookingHeightMin) : current.lookingHeightMin,
      lookingHeightMax: body.lookingHeightMax !== undefined ? asHeight(body.lookingHeightMax) : current.lookingHeightMax,
      lookingHairColors: body.lookingHairColors !== undefined ? asList(body.lookingHairColors) : current.lookingHairColors,
      lookingBodyTypes: body.lookingBodyTypes !== undefined ? asList(body.lookingBodyTypes) : current.lookingBodyTypes,
    };
    if (!next.optedIn) next.ghostMode = false;
    await saveRadarProfile(next);
    return toPublic(next);
  });
}

export async function pingRadarLocation(userId: string, lat: unknown, lon: unknown): Promise<RadarPublicProfile> {
  return runWithSystem(async () => {
    const current = await getRadarProfile(userId);
    const nextLat = Number(lat);
    const nextLon = Number(lon);
    if (!Number.isFinite(nextLat) || !Number.isFinite(nextLon) || Math.abs(nextLat) > 90 || Math.abs(nextLon) > 180) {
      throw new Error('Valid coordinates are required.');
    }
    const next = {
      ...current,
      lat: nextLat,
      lon: nextLon,
      locationUpdatedAt: new Date().toISOString(),
    };
    await saveRadarProfile(next);
    return toPublic(next);
  });
}

export async function scanRadar(userId: string): Promise<RadarScanResult> {
  return runWithSystem(async () => {
    const me = await getRadarProfile(userId);
    if (!me.optedIn || me.ghostMode || !locationFresh(me) || me.lat == null || me.lon == null) {
      return { optedIn: me.optedIn, ghostMode: me.ghostMode, nearby: null };
    }
    const others = await listDiscoverableRadarProfiles();
    let best: { hit: RadarNearbyHit; distance: number } | null = null;
    for (const other of others) {
      if (other.userId === userId || !locationFresh(other) || other.lat == null || other.lon == null) continue;
      if (!mutualMatch(me, other)) continue;
      const distance = haversineM(me.lat, me.lon, other.lat, other.lon);
      if (distance > RADIUS_M) continue;
      const heading = quantizeBearing(bearingDeg(me.lat, me.lon, other.lat, other.lon));
      const hit: RadarNearbyHit = {
        nearby: true,
        zoneLabel: 'within 50m',
        compass: heading.compass,
        bearingDeg: heading.bearingDeg,
        hint: hintFor(other),
      };
      if (!best || distance < best.distance) best = { hit, distance };
    }
    return { optedIn: me.optedIn, ghostMode: me.ghostMode, nearby: best?.hit || null };
  });
}

export async function simulateRadarNearby(userId: string): Promise<RadarScanResult> {
  if (process.env.NODE_ENV === 'production') throw new Error('Not available.');
  return runWithSystem(async () => {
    const me = await getRadarProfile(userId);
    if (!me.optedIn) {
      await saveRadarProfile({ ...me, optedIn: true, ghostMode: false });
    }
    return {
      optedIn: true,
      ghostMode: false,
      nearby: {
        nearby: true,
        zoneLabel: 'within 50m',
        compass: 'NE',
        bearingDeg: 45,
        hint: 'A mutual type match is in this 50m zone.',
      },
    };
  });
}

export async function deleteRadarForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    await deleteRadarProfile(userId);
  });
}

export { emptyRadarProfile };
