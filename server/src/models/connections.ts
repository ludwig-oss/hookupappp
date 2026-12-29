import { readFile } from 'fs/promises';
import { join } from 'path';
import { getUserById, getAllUsers } from './user.js';
import { inferAccountCreatedAt } from './photoVerification.js';
import { getUserPreference } from './discover.js';
import { matchesDiscoveryFilters } from './connectionMechanics.js';
import { usersMatchPreferences } from '../utils/preferenceMatch.js';
import { fetchNearbyVenues, fetchVenuesByType, OsmVenue } from '../utils/overpass.js';
import { usePostgres } from '../db/index.js';
import * as pgBuzzes from '../db/pg-buzzes.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';

export type BuzzStatus = 'pending' | 'accepted' | 'rejected' | 'talk_later';

export interface Buzz {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: BuzzStatus;
  createdAt: Date | string;
  respondedAt?: Date | string | null;
  location?: {
    lat: number;
    lon: number;
    venue?: string;
    venueType?: string;
  };
}

export interface VenueCount {
  venue: string;
  venueType: string;
  location: { lat: number; lon: number };
  count: number;
  users: Array<{
    id: string;
    profilePicture: string | null;
    name: string;
  }>;
}

export interface NearbyUser {
  id: string;
  name: string;
  username?: string;
  profilePicture: string | null;
  isOnline: boolean;
  circleQuiet?: boolean;
}

function isConnectionsVisible(user: { connectionsVisible?: boolean }): boolean {
  return user.connectionsVisible !== false;
}

const BUZZES_PATH = join(process.cwd(), 'server', 'data', 'buzzes.json');
const COMFORTING_MESSAGES = [
  "Your vibe attracts your tribe. Keep being you! ✨",
  "The right connection is worth waiting for. Your energy is magnetic! 💫",
  "Rejection is just redirection. Better things are coming your way! 🌟",
  "You're a catch, and the right person will see that. Stay positive! 💖",
  "Every 'no' brings you closer to your 'yes'. Keep shining! ⭐",
  "Your confidence is your superpower. Someone amazing will notice! 🦸",
  "The best connections happen when you least expect them. Stay open! 🌈",
  "You're too good to be someone's second choice. Keep moving forward! 🚀",
  "Your authentic self is your best self. The right match will appreciate that! 💎",
  "Timing is everything. Your perfect connection is on its way! ⏰",
  "You're not for everyone, and that's your superpower. Stay true! 🎯",
  "The universe is aligning something special for you. Trust the process! 🌌",
  "Your energy is too good to waste on the wrong connections. Keep going! ⚡",
  "Every closed door opens a better one. Stay optimistic! 🚪",
  "You're magnetic, and the right person will be drawn to you naturally! 🧲",
  "Your worth isn't determined by one person's choice. You're amazing! 💪",
  "The best is yet to come. Keep your heart open! ❤️",
  "You're a rare gem. The right person will recognize your value! 💎",
  "Stay positive! Your vibe attracts your tribe, and they're out there! 🌟",
  "Rejection is protection. Something better is waiting for you! 🛡️",
  "Your confidence is contagious. Keep being authentically you! 😊",
  "The right connection will appreciate everything about you. Stay patient! ⏳",
  "You're too amazing to settle. Keep your standards high! 👑",
  "Every experience teaches you something. You're growing beautifully! 🌱",
  "Your energy is powerful. The right person will match it perfectly! ⚡",
  "Stay true to yourself. Authenticity attracts authenticity! 🎭",
  "You're on your own timeline. The best connections happen naturally! 📅",
  "Your light is too bright to be dimmed. Keep shining! 💡",
  "The universe has your back. Trust that everything is working out! 🌠",
  "You're exactly where you need to be. Great things are coming! 🎁"
];

async function readBuzzes(): Promise<Buzz[]> {
  try {
    const data = await readFile(BUZZES_PATH, 'utf-8');
    return JSON.parse(data).map((buzz: Buzz) => ({
      ...buzz,
      createdAt: new Date(buzz.createdAt),
      respondedAt: buzz.respondedAt ? new Date(buzz.respondedAt) : null,
    }));
  } catch {
    return [];
  }
}

async function writeBuzzes(buzzes: Buzz[]): Promise<void> {
  await writeJsonFile(BUZZES_PATH, buzzes);
}

// Calculate distance between two coordinates (Haversine formula)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function createBuzz(buzzData: Omit<Buzz, 'id' | 'status' | 'createdAt' | 'respondedAt'>): Promise<Buzz> {
  if (usePostgres()) return pgBuzzes.createBuzz(buzzData);
  const buzzes = await readBuzzes();
  
  // Check if buzz already exists
  const existing = buzzes.find(
    b => b.fromUserId === buzzData.fromUserId && 
    b.toUserId === buzzData.toUserId && 
    b.status === 'pending'
  );
  if (existing) {
    throw new Error('Buzz already sent to this user');
  }

  const buzz: Buzz = {
    ...buzzData,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    status: 'pending',
    createdAt: new Date(),
  };
  buzzes.push(buzz);
  await writeBuzzes(buzzes);
  return buzz;
}

export async function findPendingBetween(fromUserId: string, toUserId: string): Promise<Buzz | null> {
  if (usePostgres()) return pgBuzzes.findPendingBetween(fromUserId, toUserId);
  const buzzes = await readBuzzes();
  return buzzes.find((b) => b.fromUserId === fromUserId && b.toUserId === toUserId && b.status === 'pending') || null;
}

export async function deleteBuzz(id: string, actorId: string): Promise<void> {
  if (usePostgres()) return pgBuzzes.deleteBuzz(id, actorId);
  const buzzes = await readBuzzes();
  await writeBuzzes(
    buzzes.filter((b) => !(String(b.id) === String(id) && b.fromUserId === actorId))
  );
}

export async function getBuzzesForUser(userId: string): Promise<Buzz[]> {
  if (usePostgres()) return pgBuzzes.getBuzzesForUser(userId);
  const buzzes = await readBuzzes();
  return buzzes.filter(b => b.toUserId === userId && b.status === 'pending');
}

export async function listBuzzesInvolving(userId: string): Promise<Buzz[]> {
  if (usePostgres()) return pgBuzzes.listBuzzesInvolving(userId);
  const buzzes = await readBuzzes();
  return buzzes.filter((b) => b.fromUserId === userId || b.toUserId === userId);
}

export async function getSentBuzzes(userId: string): Promise<Buzz[]> {
  if (usePostgres()) return pgBuzzes.getSentBuzzes(userId);
  const buzzes = await readBuzzes();
  return buzzes.filter(b => b.fromUserId === userId);
}

/** People you already sent interest to, or already answered — hide from nearby discovery.
 * Pending incoming stay discoverable for the list, but UI shows Accept (not Send interest).
 */
export async function getInteractedNearbyUserIds(userId: string): Promise<Set<string>> {
  if (usePostgres()) return pgBuzzes.getInteractedNearbyUserIds(userId);
  const buzzes = await readBuzzes();
  const ids = new Set<string>();
  for (const b of buzzes) {
    if (b.fromUserId === userId) ids.add(b.toUserId);
    else if (b.toUserId === userId && b.status !== 'pending') ids.add(b.fromUserId);
  }
  return ids;
}

export type RespondBuzzResponse = 'accepted' | 'rejected' | 'talk_later';

export async function respondToBuzz(
  buzzId: string,
  response: RespondBuzzResponse,
  actorId: string
): Promise<{ buzz: Buzz; comfortingMessage?: string } | null> {
  const id = String(buzzId);
  const mapped: BuzzStatus = response === 'rejected' ? 'rejected' : response === 'talk_later' ? 'talk_later' : 'accepted';
  if (usePostgres()) {
    const buzz = await pgBuzzes.respondToBuzz(id, mapped, actorId);
    if (!buzz) return null;
    return {
      buzz,
      comfortingMessage: response === 'rejected' ? getComfortingMessage() : undefined,
    };
  }
  const buzzes = await readBuzzes();
  const buzz = buzzes.find((b) => String(b.id) === id && b.toUserId === actorId);
  if (!buzz) {
    return null;
  }

  // Idempotent: accepting/declining again after a successful click should not 500
  if (buzz.status !== 'pending') {
    if (buzz.status === mapped) {
      return {
        buzz,
        comfortingMessage: response === 'rejected' ? getComfortingMessage() : undefined,
      };
    }
    throw new Error('Buzz already responded');
  }

  buzz.status = mapped;
  buzz.respondedAt = new Date();
  await writeBuzzes(buzzes);

  return {
    buzz,
    comfortingMessage: response === 'rejected' ? getComfortingMessage() : undefined,
  };
}

/** If they already sent you a pending buzz, accept both sides (mutual interest). */
export async function tryMutualBuzzMatch(
  fromUserId: string,
  toUserId: string
): Promise<{ matched: boolean; chatUserId?: string }> {
  if (usePostgres()) return pgBuzzes.tryMutualBuzzMatch(fromUserId, toUserId);
  const buzzes = await readBuzzes();
  const reverse = buzzes.find(
    (b) => b.fromUserId === toUserId && b.toUserId === fromUserId && b.status === 'pending'
  );
  if (!reverse) return { matched: false };

  reverse.status = 'accepted';
  reverse.respondedAt = new Date();
  const forward = buzzes.find(
    (b) => b.fromUserId === fromUserId && b.toUserId === toUserId && b.status === 'pending'
  );
  if (forward) {
    forward.status = 'accepted';
    forward.respondedAt = new Date();
  }
  await writeBuzzes(buzzes);
  return { matched: true, chatUserId: toUserId };
}

const NEW_ACCOUNT_MS = 2 * 24 * 60 * 60 * 1000;
/** Indoor GPS pins for two phones in the same room are often a few hundred meters apart. */
const INDOOR_MATCH_M = 500;

/** Nearby is physical only. City search is a separate international list. */
export function shouldShowNearby(opts: {
  distance: number;
  sameNetwork: boolean;
}): boolean {
  if (opts.sameNetwork) return true;
  return opts.distance <= INDOOR_MATCH_M;
}

function isFreshAccount(user: { id: string; createdAt?: string | Date | null }): boolean {
  return Date.now() - inferAccountCreatedAt(user).getTime() < NEW_ACCOUNT_MS;
}

export async function getNearbyUsers(
  userId: string,
  lat: number,
  lon: number,
  radius: number = 50,
  viewerAccuracy?: number
): Promise<NearbyUser[]> {
  void radius;
  void viewerAccuracy;
  const users = await getAllUsers();
  const user = await getUserById(userId);
  if (!user) return [];

  const userPref = await getUserPreference(userId);
  let interactedIds = new Set<string>();
  try {
    interactedIds = await getInteractedNearbyUserIds(userId);
  } catch (err) {
    console.error('getInteractedNearbyUserIds failed:', err);
  }
  const nearby: NearbyUser[] = [];

  for (const otherUser of users) {
    try {
      if (otherUser.id === userId) continue;
      if (otherUser.isPaused === true) continue;
      if (!matchesDiscoveryFilters(user, otherUser, {})) continue;
      if (interactedIds.has(otherUser.id)) continue;
      if (!isConnectionsVisible(otherUser)) continue;
      if (user.blockedUsers?.includes(otherUser.id)) continue;
      if (user.unmatchedUsers?.includes(otherUser.id)) continue;
      const { shouldHideFromDiscovery, shouldDeprioritize } = await import('./circlePrivacy.js');
      if (await shouldHideFromDiscovery(user, otherUser)) continue;
      const viewerMode = user.connectionMode === 'growth' || user.connectionMode === 'both' ? user.connectionMode : 'dating';
      const otherMode = otherUser.connectionMode === 'growth' || otherUser.connectionMode === 'both' ? otherUser.connectionMode : 'dating';
      if (viewerMode === 'dating' && otherMode === 'growth') continue;
      if (viewerMode === 'growth' && otherMode === 'dating') continue;
      const overlapQuiet = await shouldDeprioritize(user, otherUser);
      if (!otherUser.location) continue;
      const otherLat = Number(otherUser.location.lat);
      const otherLon = Number(otherUser.location.lon);
      if (!Number.isFinite(otherLat) || !Number.isFinite(otherLon)) continue;

      const updatedAt = otherUser.location.updatedAt
        ? new Date(otherUser.location.updatedAt).getTime()
        : 0;
      if (updatedAt && Date.now() - updatedAt > 24 * 60 * 60 * 1000) continue;

      const distance = calculateDistance(lat, lon, otherLat, otherLon);
      const viewerNet = user.location?.networkKey;
      const otherNet = otherUser.location.networkKey;
      const sameNetwork = Boolean(viewerNet && otherNet && viewerNet === otherNet);
      if (!shouldShowNearby({ distance, sameNetwork })) continue;

      const otherPref = await getUserPreference(otherUser.id);
      // Missing prefs must not hide someone who is physically nearby.
      // A brand-new account can show interest either way — orientation applies once both accounts are past the new-account window.
      const canFilter = Boolean(
        userPref?.orientation && otherPref?.orientation && user.gender && otherUser.gender
      );
      const freshPair = isFreshAccount(user) || isFreshAccount(otherUser);
      if (canFilter && !freshPair && !usersMatchPreferences(user, otherUser, userPref, otherPref)) continue;

      const lastActive = otherUser.location.updatedAt
        ? new Date(otherUser.location.updatedAt).getTime()
        : 0;
      const isOnline = Date.now() - lastActive < 8 * 60 * 1000;

      nearby.push({
        id: otherUser.id,
        name: otherUser.name,
        username: otherUser.username,
        profilePicture: otherUser.profilePicture,
        isOnline,
        circleQuiet: overlapQuiet,
      });
    } catch (err) {
      console.error('Skip nearby candidate', otherUser?.id, err);
    }
  }

  return nearby.sort((a, b) => {
    if (Boolean(a.circleQuiet) !== Boolean(b.circleQuiet)) return a.circleQuiet ? 1 : -1;
    return (b.isOnline ? 1 : 0) - (a.isOnline ? 1 : 0);
  });
}

function matchesOrientationForVenue(
  viewer: { gender?: string | null },
  other: { gender?: string | null },
  userPref: Awaited<ReturnType<typeof getUserPreference>>,
  otherPref: Awaited<ReturnType<typeof getUserPreference>>
): boolean {
  return usersMatchPreferences(viewer, other, userPref, otherPref);
}

/** Radius in meters around a real-world venue to count app users as "at" that venue */
const VENUE_USER_RADIUS_M = 800;
const CITY_SCALE_RADIUS_M = 14000;
const CITY_SCALE_TYPES = new Set([
  'administrative',
  'city',
  'town',
  'municipality',
  'suburb',
  'neighbourhood',
  'neighborhood',
  'place',
  'boundary',
  'county',
  'state',
  'province',
]);

function radiusForVenue(venueType: string): number {
  const t = String(venueType || '').toLowerCase();
  if (CITY_SCALE_TYPES.has(t)) return CITY_SCALE_RADIUS_M;
  return VENUE_USER_RADIUS_M;
}

function sharedLookingForCount(
  mine: string[] | undefined | null,
  theirs: string[] | undefined | null
): number {
  if (!Array.isArray(mine) || !Array.isArray(theirs) || !mine.length || !theirs.length) return 0;
  const set = new Set(theirs.map((x) => String(x).toLowerCase()));
  return mine.filter((x) => set.has(String(x).toLowerCase())).length;
}

export async function getVenueCounts(
  userId: string,
  lat: number,
  lon: number,
  radius: number = 1000
): Promise<VenueCount[]> {
  const user = await getUserById(userId);
  if (!user) return [];

  const userPref = await getUserPreference(userId);
  if (!userPref) return [];

  // Fetch real-world venues from OpenStreetMap (worldwide, live)
  const osmVenues = await fetchNearbyVenues(lat, lon, radius);
  const allUsers = await getAllUsers();

  const result: VenueCount[] = [];

  for (const poi of osmVenues) {
    const usersAtVenue: Array<{ id: string; profilePicture: string | null; name: string }> = [];

    for (const otherUser of allUsers) {
      if (otherUser.id === userId) continue;
      if (otherUser.isPaused === true) continue;
      if (!matchesDiscoveryFilters(user, otherUser, {})) continue;
      if (user.blockedUsers?.includes(otherUser.id)) continue;
      if (!otherUser.location) continue;

      const distance = calculateDistance(
        poi.lat, poi.lon,
        otherUser.location.lat, otherUser.location.lon
      );
      if (distance > radiusForVenue(poi.venueType)) continue;

      const otherPref = await getUserPreference(otherUser.id);
      if (!otherPref) continue;
      if (!matchesOrientationForVenue(user, otherUser, userPref, otherPref)) continue;

      usersAtVenue.push({
        id: otherUser.id,
        profilePicture: otherUser.profilePicture,
        name: otherUser.name,
      });
    }

    result.push({
      venue: poi.name,
      venueType: poi.venueType,
      location: { lat: poi.lat, lon: poi.lon },
      count: usersAtVenue.length,
      users: usersAtVenue,
    });
  }

  return result.sort((a, b) => b.count - a.count);
}

/** Return venue name, type, location and preference-match count (no user list). For search-places. */
export interface VenueCountOnly {
  venue: string;
  venueType: string;
  location: { lat: number; lon: number };
  /** People nearby who match your dating orientation / preferences. */
  count: number;
  /** Shared looking-for tags with those people (higher = stronger preference fit). */
  preferenceHits: number;
}

export async function getCountsForOsmVenues(
  userId: string,
  osmVenues: OsmVenue[]
): Promise<VenueCountOnly[]> {
  const user = await getUserById(userId);
  if (!user) return [];
  const userPref = await getUserPreference(userId);
  const myLooking = userPref?.lookingFor || [];
  const allUsers = await getAllUsers();
  const result: VenueCountOnly[] = [];

  for (const poi of osmVenues) {
    let count = 0;
    let preferenceHits = 0;
    const radius = radiusForVenue(poi.venueType);
    const poiCityHint = String(poi.name || '')
      .split(',')[0]
      ?.trim()
      .toLowerCase();

    for (const otherUser of allUsers) {
      try {
        if (otherUser.id === userId) continue;
        if (user.blockedUsers?.includes(otherUser.id)) continue;

        let near = false;
        if (
          otherUser.location &&
          Number.isFinite(otherUser.location.lat) &&
          Number.isFinite(otherUser.location.lon)
        ) {
          const distance = calculateDistance(poi.lat, poi.lon, otherUser.location.lat, otherUser.location.lon);
          near = distance <= radius;
        }
        // City-scale fallback: profile city name matches the searched place
        if (!near && poiCityHint && otherUser.city) {
          const oc = String(otherUser.city).toLowerCase().trim();
          if (oc === poiCityHint || oc.includes(poiCityHint) || poiCityHint.includes(oc)) {
            near = CITY_SCALE_TYPES.has(String(poi.venueType || '').toLowerCase());
          }
        }
        if (!near) continue;

        const otherPref = await getUserPreference(otherUser.id);
        if (!matchesOrientationForVenue(user, otherUser, userPref, otherPref)) continue;
        count++;
        preferenceHits += Math.max(1, sharedLookingForCount(myLooking, otherPref?.lookingFor));
      } catch {
        /* skip bad user row */
      }
    }
    result.push({
      venue: poi.name,
      venueType: poi.venueType,
      location: { lat: poi.lat, lon: poi.lon },
      count,
      preferenceHits,
    });
  }
  return result.sort((a, b) => b.preferenceHits - a.preferenceHits || b.count - a.count);
}

export function getComfortingMessage(): string {
  const randomIndex = Math.floor(Math.random() * COMFORTING_MESSAGES.length);
  return COMFORTING_MESSAGES[randomIndex];
}
