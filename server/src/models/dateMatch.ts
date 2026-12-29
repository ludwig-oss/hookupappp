import { mkdir, readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { DATE_IDEAS, LOOKING_FOR_OPTIONS, getIdeaById, validLookingFor, toDiscoverLookingFor, fromDiscoverLookingFor, type DateIdea } from '../data/dateMatchCatalog.js';
import {
  computeTravelGap,
  DATE_ARENA_FAR_KM,
  localizeIdea,
  localizeIdeaCatalog,
  allDateIdeaBases,
  getAnyIdeaById,
} from '../data/dateMatchLocalize.js';
import { accountIsPaused, getAllUsers, getUserById, updateUserProfile, unmatchUser } from './user.js';
import { getUserPreference, setUserPreference } from './discover.js';
import { isSseConnected } from '../realtime/notifications.js';
import { userHasFeature } from './premium.js';
import { ensureMatchConversation } from './chat.js';

export const FREE_SEARCHES_PER_MONTH = 3;
export const FREE_ARENA_DATES = 4;
export const CANCELLATION_FINE_EUR = 10;
export const SCAM_CANCEL_FINE_EUR = 30;
export const CANCEL_FREE_HOURS = 4;
export const GUIDE_LAWYER_CUT_PERCENT = 80;
export const GOLD_PLAN_PRICE_EUR = 114;
/** Reveal name/photo + unlock chat when both check in within this distance (km). */
export const DATE_PROXIMITY_KM = 0.25;

export type DateMatchStatus =
  | 'searching'
  | 'pending'
  | 'proposed'
  | 'awaiting_accept'
  | 'picking_idea'
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'cancel_pending_proof'
  | 'declined'
  | 'expired';

export interface DateCheckIn {
  lat: number;
  lon: number;
  at: string;
  lateNote?: string | null;
}

export interface PublicUserCard {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  interestLevel: number;
  online: boolean;
  city?: string;
  country?: string;
}

export interface DateMatch {
  id: string;
  userId1: string;
  userId2: string;
  lookingFor: string[];
  status: DateMatchStatus;
  interest1: number;
  interest2: number;
  user1Accepted: boolean;
  user2Accepted: boolean;
  user1FreeSlots: string[];
  user2FreeSlots: string[];
  agreedSlot: string | null;
  ideaId: string | null;
  ideaTitle: string | null;
  ideaDetail: string | null;
  ideaCategory: DateIdea['category'] | null;
  scheduledAt: string | null;
  chatUnlocked: boolean;
  /** Name/photo stay hidden until both are near the meeting spot. */
  identityRevealed: boolean;
  user1CheckIn?: DateCheckIn | null;
  user2CheckIn?: DateCheckIn | null;
  user1Continue: boolean | null;
  user2Continue: boolean | null;
  user1GoingWell: boolean | null;
  user2GoingWell: boolean | null;
  user1ContinueReason?: string | null;
  user2ContinueReason?: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  cancelProofUrl: string | null;
  /** Partner must accept doctor's notice / emergency proof. */
  cancelProofStatus?: 'none' | 'pending' | 'accepted' | 'rejected' | null;
  finePaidTo: string | null;
  fineEur: number;
  /** Same-country distance between the pair (km), when known. */
  distanceKm?: number | null;
  sameCity?: boolean;
  travelFar?: boolean;
  meetingCity?: string | null;
  user1TravelOk?: boolean | null;
  user2TravelOk?: boolean | null;
  createdAt: string;
  updatedAt: string;
}

export interface SearchQueueEntry {
  userId: string;
  lookingFor: string[];
  /** city = same city only; country = any city in the same country */
  cityScope: 'city' | 'country';
  startedAt: string;
}

export interface UsedIdea {
  userId: string;
  ideaId: string;
  usedAt: string;
}

export interface SearchUsage {
  userId: string;
  monthKey: string;
  count: number;
}

export interface PitchOffer {
  id: string;
  fromUserId: string;
  toUserId: string;
  source: 'reject' | 'direct';
  interestId?: string;
  text: string;
  status: 'awaiting_pitch' | 'pending_review' | 'accepted' | 'rejected';
  createdAt: string;
  respondedAt?: string | null;
}

export interface LawyerMessage {
  id: string;
  fromUserId: string;
  content: string;
  createdAt: string;
}

export interface LawyerSession {
  id: string;
  clientUserId: string;
  targetUserId: string | null;
  guideUserId: string;
  status: 'picking' | 'pitching' | 'accepted' | 'rejected' | 'closed';
  lastMessageUntil: string | null;
  monthKey: string;
  payoutCredited: boolean;
  messages: LawyerMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface DateChatLock {
  locked: boolean;
  unlockAt: string | null;
  matchId: string | null;
  reason: string;
  scheduledAt: string | null;
  ideaTitle: string | null;
}

const DATA_DIR = join(process.cwd(), 'server', 'data');
const MATCHES_PATH = join(DATA_DIR, 'date-matches.json');
const QUEUE_PATH = join(DATA_DIR, 'date-match-queue.json');
const USED_PATH = join(DATA_DIR, 'date-match-used-ideas.json');
const USAGE_PATH = join(DATA_DIR, 'date-match-search-usage.json');
const PITCH_PATH = join(DATA_DIR, 'date-match-pitches.json');
const LAWYER_PATH = join(DATA_DIR, 'date-match-lawyer.json');

function nid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function monthKey(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function sameCalendarDay(iso: string | null, now = new Date()): boolean {
  if (!iso) return false;
  const a = new Date(iso);
  return a.getFullYear() === now.getFullYear() && a.getMonth() === now.getMonth() && a.getDate() === now.getDate();
}

function dayReached(iso: string | null, now = new Date()): boolean {
  if (!iso) return false;
  const a = new Date(iso);
  const start = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return today >= start;
}

async function readJson<T>(path: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(path: string, data: unknown): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(path, JSON.stringify(data, null, 2));
}

async function readMatches(): Promise<DateMatch[]> {
  return readJson(MATCHES_PATH, []);
}

export async function listDateMatchesForUser(userId: string): Promise<DateMatch[]> {
  const matches = await readMatches();
  return matches.filter((m) => m.userId1 === userId || m.userId2 === userId);
}
async function writeMatches(list: DateMatch[]): Promise<void> {
  await writeJson(MATCHES_PATH, list);
}
async function readQueue(): Promise<SearchQueueEntry[]> {
  const list = await readJson<SearchQueueEntry[]>(QUEUE_PATH, []);
  return list.map((q) => ({
    ...q,
    cityScope: q.cityScope === 'country' ? 'country' : 'city',
  }));
}
async function writeQueue(list: SearchQueueEntry[]): Promise<void> {
  await writeJson(QUEUE_PATH, list);
}
async function readUsed(): Promise<UsedIdea[]> {
  return readJson(USED_PATH, []);
}
async function writeUsed(list: UsedIdea[]): Promise<void> {
  await writeJson(USED_PATH, list);
}
async function readUsage(): Promise<SearchUsage[]> {
  return readJson(USAGE_PATH, []);
}
async function writeUsage(list: SearchUsage[]): Promise<void> {
  await writeJson(USAGE_PATH, list);
}
async function readPitches(): Promise<PitchOffer[]> {
  return readJson(PITCH_PATH, []);
}
async function writePitches(list: PitchOffer[]): Promise<void> {
  await writeJson(PITCH_PATH, list);
}
async function readLawyer(): Promise<LawyerSession[]> {
  return readJson(LAWYER_PATH, []);
}
async function writeLawyer(list: LawyerSession[]): Promise<void> {
  await writeJson(LAWYER_PATH, list);
}

export function catalog(city?: string | null, country?: string | null) {
  const ideas = localizeIdeaCatalog(DATE_IDEAS, city, country);
  return {
    lookingFor: LOOKING_FOR_OPTIONS,
    ideas,
    hobbyCount: ideas.filter((d) => d.category === 'hobby').length,
    goodDeedCount: ideas.filter((d) => d.category === 'good_deed').length,
    dateCount: ideas.filter((d) => d.category === 'date').length,
    freeSearchesPerMonth: FREE_SEARCHES_PER_MONTH,
    cancellationFineEur: CANCELLATION_FINE_EUR,
    scamCancelFineEur: SCAM_CANCEL_FINE_EUR,
    farKm: DATE_ARENA_FAR_KM,
    city: city || null,
    country: country || null,
  };
}

export async function catalogForUser(userId: string) {
  const u = await getUserById(userId);
  return catalog(u?.city, u?.country);
}

function ideaPool(): DateIdea[] {
  return allDateIdeaBases(DATE_IDEAS);
}

export async function getSavedLookingFor(userId: string): Promise<string[]> {
  const user = await getUserById(userId);
  const stored = validLookingFor(user?.dateLookingFor);
  if (stored.length) return stored;
  try {
    const pref = await getUserPreference(userId);
    return fromDiscoverLookingFor(pref?.lookingFor);
  } catch {
    return [];
  }
}

export async function saveDateLookingFor(userId: string, lookingFor: string[]): Promise<string[]> {
  const valid = validLookingFor(lookingFor);
  if (!valid.length) throw new Error('Pick what you are looking for');
  const existing = await getUserById(userId);
  if (!existing) throw new Error('User not found');
  await updateUserProfile(userId, { dateLookingFor: valid });
  try {
    const pref = await getUserPreference(userId);
    await setUserPreference(userId, {
      lookingFor: toDiscoverLookingFor(valid),
      orientation: pref?.orientation,
    });
  } catch {
    /* discover prefs are optional */
  }
  return valid;
}

export async function computeInterestLevel(userId: string): Promise<number> {
  let score = 40;
  try {
    const user = await getUserById(userId);
    if (user) {
      const tier = user.financialTier;
      const stage = String(user.lifeStage || '').toLowerCase();
      // Higher life check-in choices → more visible interest + preference reach
      if (tier === 'wealthy' || stage === 'established') score += 35;
      else if (tier === 'stable' || stage === 'stable') score += 18;
      else if (tier === 'building' || stage === 'building') score += 4;
      if (user.isFamousOrInfluencer || user.publicFigureVerified) score += 12;
    }
  } catch {
    /* optional */
  }
  try {
    const { getInterestsForUser: act } = await import('./activity.js');
    const a = await act(userId);
    score += Math.min(30, a.received.length * 4);
  } catch {
    /* optional */
  }
  try {
    const { getInterestsForUser: disc } = await import('./discover.js');
    const d = await disc(userId);
    score += Math.min(20, d.received.length * 3);
  } catch {
    /* optional */
  }
  try {
    const { getBuzzesForUser } = await import('./connections.js');
    const buzz = await getBuzzesForUser(userId);
    score += Math.min(20, (buzz || []).length * 2);
  } catch {
    /* optional */
  }
  const matches = await readMatches();
  const done = matches.filter(
    (m) => (m.userId1 === userId || m.userId2 === userId) && (m.status === 'scheduled' || m.status === 'completed')
  );
  score += Math.min(20, done.length * 5);
  return Math.max(10, Math.min(99, Math.round(score)));
}

/** Top life-check tiers: established life stage or very comfortable / wealthy finances. */
export function hasTopLifeTier(user: { financialTier?: string | null; lifeStage?: string | null }): boolean {
  const tier = String(user.financialTier || '').toLowerCase();
  const stage = String(user.lifeStage || '').toLowerCase();
  return tier === 'wealthy' || stage === 'established';
}

export async function countCompletedArenaDates(userId: string): Promise<number> {
  const matches = await readMatches();
  return matches.filter(
    (m) =>
      (m.userId1 === userId || m.userId2 === userId) &&
      (m.status === 'completed' || m.status === 'scheduled' || m.status === 'cancelled')
  ).length;
}

export async function canStartMoreArenaDates(userId: string): Promise<{ ok: boolean; used: number; limit: number | null }> {
  const unlimited = await userHasFeature(userId, 'unlimited_searches');
  const used = await countCompletedArenaDates(userId);
  if (unlimited) return { ok: true, used, limit: null };
  return { ok: used < FREE_ARENA_DATES, used, limit: FREE_ARENA_DATES };
}

async function toCard(userId: string): Promise<PublicUserCard | null> {
  const u = await getUserById(userId);
  if (!u) return null;
  let online = isSseConnected(userId);
  try {
    const { isSimulatorUserId } = await import('../simulator/runtime.js');
    if (isSimulatorUserId(userId)) online = true;
  } catch {
    /* ignore */
  }
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    profilePicture: u.profilePicture ?? null,
    interestLevel: await computeInterestLevel(userId),
    online,
    city: u.city,
    country: u.country,
  };
}

function overlapLooking(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return true;
  return a.some((x) => b.includes(x));
}

function normPlace(s?: string | null): string {
  return String(s || '')
    .trim()
    .toLowerCase();
}

export type DateCityScope = 'city' | 'country';

/** Date Arena location filter: my city only, or any city in my country. */
export function locationFitsDateSearch(
  scope: DateCityScope,
  me: { city?: string | null; country?: string | null },
  other: { city?: string | null; country?: string | null }
): boolean {
  const myCountry = normPlace(me.country);
  const theirCountry = normPlace(other.country);
  if (!myCountry || !theirCountry || myCountry !== theirCountry) return false;
  if (scope === 'country') return true;
  const myCity = normPlace(me.city);
  const theirCity = normPlace(other.city);
  return Boolean(myCity && theirCity && myCity === theirCity);
}

function parseCityScope(raw: unknown): DateCityScope {
  return raw === 'country' ? 'country' : 'city';
}

function otherId(m: DateMatch, userId: string): string {
  return m.userId1 === userId ? m.userId2 : m.userId1;
}

export async function getSearchQuota(userId: string): Promise<{
  used: number;
  limit: number | null;
  remaining: number | null;
  unlimited: boolean;
  monthKey: string;
}> {
  const unlimited = await userHasFeature(userId, 'unlimited_searches');
  const key = monthKey();
  const usage = await readUsage();
  const row = usage.find((u) => u.userId === userId && u.monthKey === key);
  const used = row?.count || 0;
  if (unlimited) return { used, limit: null, remaining: null, unlimited: true, monthKey: key };
  return {
    used,
    limit: FREE_SEARCHES_PER_MONTH,
    remaining: Math.max(0, FREE_SEARCHES_PER_MONTH - used),
    unlimited: false,
    monthKey: key,
  };
}

async function bumpSearchUsage(userId: string): Promise<void> {
  const key = monthKey();
  const usage = await readUsage();
  const row = usage.find((u) => u.userId === userId && u.monthKey === key);
  if (row) row.count += 1;
  else usage.push({ userId, monthKey: key, count: 1 });
  await writeUsage(usage);
}

export async function startSearch(
  userId: string,
  lookingFor: string[],
  cityScopeRaw: unknown = 'city'
): Promise<{
  quota: Awaited<ReturnType<typeof getSearchQuota>>;
  searching: boolean;
  match: DateMatch | null;
  other: PublicUserCard | null;
  me: PublicUserCard | null;
  needUpgrade?: boolean;
  cityScope?: DateCityScope;
}> {
  let valid = validLookingFor(lookingFor);
  if (!valid.length) valid = await getSavedLookingFor(userId);
  if (valid.length === 0) throw new Error('Pick what you are looking for');
  await saveDateLookingFor(userId, valid);

  const cityScope = parseCityScope(cityScopeRaw);
  const dateQuota = await canStartMoreArenaDates(userId);
  if (!dateQuota.ok) {
    return {
      quota: await getSearchQuota(userId),
      searching: false,
      match: null,
      other: null,
      me: await toCard(userId),
      needUpgrade: true,
      cityScope,
    };
  }
  const quota = await getSearchQuota(userId);
  if (!quota.unlimited && (quota.remaining ?? 0) <= 0) {
    return {
      quota,
      searching: false,
      match: null,
      other: null,
      me: await toCard(userId),
      needUpgrade: true,
      cityScope,
    };
  }

  const meUserRaw = await getUserById(userId);
  if (!meUserRaw) throw new Error('User not found');

  let meUser = meUserRaw;
  // Simulator: blank Profile geo was aborting search with a flash — fill a test city and keep going
  try {
    const { isSimulatorEnabled } = await import('../simulator/runtime.js');
    const { suggestSimGeoFallback } = await import('../simulator/dateArena.js');
    if (isSimulatorEnabled()) {
      const geo = suggestSimGeoFallback(meUser);
      if (geo) {
        const { updateUserProfile } = await import('./user.js');
        const patched = await updateUserProfile(userId, {
          country: geo.country,
          city: geo.city,
        });
        if (patched) meUser = patched;
        else meUser = { ...meUser, country: geo.country, city: geo.city };
      }
    }
  } catch {
    /* optional */
  }

  if (accountIsPaused(meUser)) {
    return {
      quota: await getSearchQuota(userId),
      searching: false,
      match: null,
      other: null,
      me: await toCard(userId),
      cityScope,
    };
  }

  if (!normPlace(meUser.country)) {
    throw new Error('Set your country in Profile before searching Date Arena.');
  }
  if (cityScope === 'city' && !normPlace(meUser.city)) {
    throw new Error('Set your city in Profile to search your city only — or choose any city in your country.');
  }
  const blocked = new Set([...(meUser.blockedUsers || []), ...(meUser.unmatchedUsers || [])]);

  // Unlimited (Plus / Gold / Platinum) still counts usage for analytics but never blocks
  await bumpSearchUsage(userId);

  const queue = (await readQueue()).filter((q) => q.userId !== userId);
  queue.push({
    userId,
    lookingFor: valid,
    cityScope,
    startedAt: new Date().toISOString(),
  });
  await writeQueue(queue);

  const myScore = await computeInterestLevel(userId);
  const meTop = hasTopLifeTier(meUser);
  const candidates = queue.filter((q) => q.userId !== userId && overlapLooking(valid, q.lookingFor));

  const scored: { entry: SearchQueueEntry; score: number; diff: number; prefBoost: number }[] = [];
  for (const entry of candidates) {
    const other = await getUserById(entry.userId);
    if (!other || accountIsPaused(other)) continue;
    if (blocked.has(entry.userId) || (other.blockedUsers || []).includes(userId) || (other.unmatchedUsers || []).includes(userId)) continue;
    if (other.relationshipStatus === 'In a relationship') continue;
    if (!locationFitsDateSearch(cityScope, meUser, other)) continue;
    const existing = (await readMatches()).find(
      (m) =>
        ((m.userId1 === userId && m.userId2 === entry.userId) || (m.userId1 === entry.userId && m.userId2 === userId)) &&
        ['searching', 'pending', 'proposed', 'awaiting_accept', 'picking_idea', 'scheduled'].includes(m.status)
    );
    if (existing) continue;
    const score = await computeInterestLevel(entry.userId);
    const prefBoost = overlapLooking(valid, entry.lookingFor)
      ? meTop
        ? 40
        : 10
      : 0;
    scored.push({ entry, score: score + prefBoost, diff: Math.abs(score - myScore) - prefBoost, prefBoost });
  }

  // Top-tier users: strongly prefer people who share their dating intent
  scored.sort((a, b) => (meTop ? b.prefBoost - a.prefBoost || a.diff - b.diff : a.diff - b.diff));
  let pick = scored[0];
  if (scored.length > 1 && Math.random() < 0.28) {
    const higher = scored.filter((s) => s.score > myScore);
    if (higher.length) pick = higher[0];
  }

  // Simulator: no one in the live queue → match a mock so Date Arena is testable
  if (!pick) {
    try {
      const { isSimulatorEnabled } = await import('../simulator/runtime.js');
      const { pickSimulatorDatePartner } = await import('../simulator/dateArena.js');
      if (isSimulatorEnabled()) {
        const sim = await pickSimulatorDatePartner({
          seekerId: userId,
          lookingFor: valid,
          cityScope,
          seeker: meUser,
        });
        if (sim) {
          const { splitUsersForWrite } = await import('../simulator/runtime.js');
          splitUsersForWrite([sim]);
          pick = {
            entry: {
              userId: sim.id,
              lookingFor: (sim as { dateLookingFor?: string[] }).dateLookingFor || valid,
              cityScope,
              startedAt: new Date().toISOString(),
            },
            score: await computeInterestLevel(sim.id),
            diff: 0,
            prefBoost: 20,
          };
        }
      }
    } catch {
      /* optional */
    }
  }

  if (!pick) {
    return {
      quota: await getSearchQuota(userId),
      searching: true,
      match: null,
      other: null,
      me: await toCard(userId),
      cityScope,
    };
  }

  let pickIsSim = false;
  try {
    const { isSimulatorUserId } = await import('../simulator/runtime.js');
    pickIsSim = isSimulatorUserId(pick.entry.userId);
  } catch {
    pickIsSim = false;
  }
  const bothOnline = (isSseConnected(userId) && isSseConnected(pick.entry.userId)) || pickIsSim;
  const otherUser = await getUserById(pick.entry.userId);
  const travel = computeTravelGap(meUser, otherUser || {});
  if (!travel.sameCountry) {
    throw new Error('Date Arena only matches people in your country.');
  }
  const now = new Date().toISOString();
  const match: DateMatch = {
    id: nid(),
    userId1: userId,
    userId2: pick.entry.userId,
    lookingFor: valid,
    status: bothOnline ? 'awaiting_accept' : 'pending',
    interest1: myScore,
    interest2: pick.score,
    user1Accepted: false,
    user2Accepted: false,
    user1FreeSlots: [],
    user2FreeSlots: [],
    agreedSlot: null,
    ideaId: null,
    ideaTitle: null,
    ideaDetail: null,
    ideaCategory: null,
    scheduledAt: null,
    chatUnlocked: false,
    identityRevealed: false,
    user1CheckIn: null,
    user2CheckIn: null,
    user1Continue: null,
    user2Continue: null,
    user1GoingWell: null,
    user2GoingWell: null,
    user1ContinueReason: null,
    user2ContinueReason: null,
    cancelledBy: null,
    cancelReason: null,
    cancelProofUrl: null,
    cancelProofStatus: 'none',
    finePaidTo: null,
    fineEur: 0,
    distanceKm: travel.distanceKm,
    sameCity: travel.sameCity,
    travelFar: travel.travelFar,
    meetingCity: travel.meetingCity,
    user1TravelOk: travel.travelFar ? null : true,
    user2TravelOk: travel.travelFar ? null : true,
    createdAt: now,
    updatedAt: now,
  };

  // Simulator mock: already "accepted" + free times so you can Accept → roll the date
  if (pickIsSim) {
    const slots = [1, 2, 3].map((d) => new Date(Date.now() + d * 24 * 60 * 60 * 1000).toISOString());
    if (match.userId2 === pick.entry.userId) {
      match.user2Accepted = true;
      match.user2FreeSlots = slots;
    } else {
      match.user1Accepted = true;
      match.user1FreeSlots = slots;
    }
  }

  const matches = await readMatches();
  matches.push(match);
  await writeMatches(matches);

  const nextQueue = (await readQueue()).filter((q) => q.userId !== userId && q.userId !== pick.entry.userId);
  await writeQueue(nextQueue);

  return {
    quota: await getSearchQuota(userId),
    searching: false,
    match,
    other: await toCard(pick.entry.userId),
    me: await toCard(userId),
    cityScope,
  };
}

export async function cancelSearch(userId: string): Promise<void> {
  const queue = (await readQueue()).filter((q) => q.userId !== userId);
  await writeQueue(queue);
}

export async function pollSearch(userId: string): Promise<{
  searching: boolean;
  match: DateMatch | null;
  other: PublicUserCard | null;
  me: PublicUserCard | null;
}> {
  const matches = await readMatches();
  const open = matches
    .filter(
      (m) =>
        (m.userId1 === userId || m.userId2 === userId) &&
        ['pending', 'proposed', 'awaiting_accept', 'picking_idea', 'scheduled', 'cancel_pending_proof'].includes(
          m.status
        )
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  if (open) {
    if (open.status === 'pending') {
      const oid = otherId(open, userId);
      if (isSseConnected(userId) && isSseConnected(oid)) {
        open.status = 'awaiting_accept';
        open.updatedAt = new Date().toISOString();
        await writeMatches(matches);
      }
    }
    const card = await toCard(otherId(open, userId));
    const hide =
      (open.status === 'scheduled' || open.status === 'cancel_pending_proof') && !shouldRevealIdentity(open);
    return {
      searching: false,
      match: open,
      other: hide ? maskCard(card) : card,
      me: await toCard(userId),
    };
  }

  const inQueue = (await readQueue()).some((q) => q.userId === userId);
  return { searching: inQueue, match: null, other: null, me: await toCard(userId) };
}

export async function setAvailability(userId: string, matchId: string, slots: string[]): Promise<DateMatch> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  const clean = slots.map((s) => String(s).slice(0, 40)).filter(Boolean).slice(0, 8);
  if (m.userId1 === userId) m.user1FreeSlots = clean;
  else m.user2FreeSlots = clean;
  const shared = m.user1FreeSlots.filter((s) => m.user2FreeSlots.includes(s));
  m.agreedSlot = shared[0] || null;
  m.updatedAt = new Date().toISOString();
  await writeMatches(matches);
  return m;
}

export async function respondMatch(userId: string, matchId: string, accept: boolean): Promise<DateMatch> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (!['pending', 'awaiting_accept', 'proposed'].includes(m.status)) throw new Error('This match is no longer waiting');

  if (!accept) {
    m.status = 'declined';
    m.updatedAt = new Date().toISOString();
    await writeMatches(matches);
    return m;
  }

  if (m.travelFar) {
    const ok = m.userId1 === userId ? m.user1TravelOk : m.user2TravelOk;
    if (ok !== true) {
      throw new Error('They are far in your country — tap “I can make it” first, or say it is too far.');
    }
  }

  if (m.userId1 === userId) m.user1Accepted = true;
  else m.user2Accepted = true;
  m.updatedAt = new Date().toISOString();

  if (m.user1Accepted && m.user2Accepted) {
    m.status = 'picking_idea';
  }
  await writeMatches(matches);
  return m;
}

/** Same-country but far: each person confirms they can travel, or declines as too far. */
export async function setTravelOk(userId: string, matchId: string, canMakeIt: boolean): Promise<DateMatch> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (!['pending', 'awaiting_accept', 'proposed'].includes(m.status)) {
    throw new Error('This match is no longer waiting');
  }
  if (!canMakeIt) {
    m.status = 'declined';
    m.cancelReason = 'Too far to make the date';
    m.cancelledBy = userId;
    m.updatedAt = new Date().toISOString();
    await writeMatches(matches);
    return m;
  }
  if (m.userId1 === userId) m.user1TravelOk = true;
  else m.user2TravelOk = true;
  m.updatedAt = new Date().toISOString();
  await writeMatches(matches);
  return m;
}

function unusedIdeasForPair(used: UsedIdea[], userId1: string, userId2: string): DateIdea[] {
  const usedIds = new Set(
    used.filter((u) => u.userId === userId1 || u.userId === userId2).map((u) => u.ideaId)
  );
  const pool = ideaPool().filter((d) => !usedIds.has(d.id));
  return pool.length ? pool : ideaPool();
}

async function localizeForMatch(m: DateMatch, idea: DateIdea): Promise<DateIdea> {
  const u1 = await getUserById(m.userId1);
  const u2 = await getUserById(m.userId2);
  const city = m.meetingCity || u1?.city || u2?.city || null;
  const country = u1?.country || u2?.country || null;
  const alt = u1?.city && u2?.city && normPlace(u1.city) !== normPlace(u2.city) ? u2.city : null;
  return localizeIdea(idea, city, country, alt);
}

async function applyIdeaToMatch(m: DateMatch, idea: DateIdea): Promise<DateMatch> {
  const matches = await readMatches();
  const row = matches.find((x) => x.id === m.id);
  if (!row) throw new Error('Match not found');
  if (row.ideaId) return row;

  const localized = await localizeForMatch(row, idea);
  const used = await readUsed();
  row.ideaId = localized.id;
  row.ideaTitle = localized.title;
  row.ideaDetail = localized.detail;
  row.ideaCategory = localized.category;
  row.status = 'scheduled';
  const slot = row.agreedSlot || row.user1FreeSlots[0] || row.user2FreeSlots[0];
  const when = slot ? new Date(slot) : new Date(Date.now() + 48 * 60 * 60 * 1000);
  if (Number.isNaN(when.getTime())) {
    row.scheduledAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  } else {
    row.scheduledAt = when.toISOString();
  }
  row.updatedAt = new Date().toISOString();
  used.push({ userId: row.userId1, ideaId: localized.id, usedAt: row.updatedAt });
  used.push({ userId: row.userId2, ideaId: localized.id, usedAt: row.updatedAt });
  await writeUsed(used);
  await writeMatches(matches);

  const dateLabel = new Date(row.scheduledAt).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  await ensureMatchConversation(
    row.userId1,
    row.userId2,
    `Date Arena: you're set up for “${localized.title}” on ${dateLabel}. Name and photo stay hidden until you are near each other — then chat unlocks.`
  );
  return row;
}

export async function spinDateIdea(userId: string, matchId: string): Promise<DateMatch> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (m.status !== 'picking_idea' && m.status !== 'scheduled') throw new Error('Accept the match first');
  if (m.ideaId) return m;

  const used = await readUsed();
  const pool = unusedIdeasForPair(used, m.userId1, m.userId2);
  const idea = pool[Math.floor(Math.random() * pool.length)];
  return applyIdeaToMatch(m, idea);
}

export async function selectDateIdea(userId: string, matchId: string, ideaId: string): Promise<DateMatch> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (m.status !== 'picking_idea' && m.status !== 'scheduled') throw new Error('Accept the match first');
  if (m.ideaId) return m;

  const idea = getAnyIdeaById(ideaId, ideaPool()) || getIdeaById(ideaId);
  if (!idea) throw new Error('Unknown date idea');

  const used = await readUsed();
  const pool = unusedIdeasForPair(used, m.userId1, m.userId2);
  const allowed = pool.some((d) => d.id === idea.id) || pool.length === ideaPool().length;
  if (!allowed) throw new Error('That idea was already used — pick another or tap ?');

  return applyIdeaToMatch(m, idea);
}

export async function getDateChatLock(userId: string, otherUserId: string): Promise<DateChatLock> {
  const matches = await readMatches();
  const m = matches
    .filter(
      (x) =>
        ((x.userId1 === userId && x.userId2 === otherUserId) || (x.userId1 === otherUserId && x.userId2 === userId)) &&
        (x.status === 'scheduled' || x.status === 'completed')
    )
    .sort((a, b) => (b.scheduledAt || '').localeCompare(a.scheduledAt || ''))[0];

  if (!m) return { locked: false, unlockAt: null, matchId: null, reason: '', scheduledAt: null, ideaTitle: null };

  if (m.status === 'completed') {
    const c1 = m.userId1 === userId ? m.user1Continue : m.user2Continue;
    const c2 = m.userId1 === userId ? m.user2Continue : m.user1Continue;
    if (c1 === false || c2 === false) {
      return {
        locked: true,
        unlockAt: null,
        matchId: m.id,
        reason: 'This date chat ended because one of you did not want to keep talking.',
        scheduledAt: m.scheduledAt,
        ideaTitle: m.ideaTitle,
      };
    }
    return { locked: false, unlockAt: null, matchId: m.id, reason: '', scheduledAt: m.scheduledAt, ideaTitle: m.ideaTitle };
  }

  if (m.chatUnlocked || m.identityRevealed) {
    return { locked: false, unlockAt: m.scheduledAt, matchId: m.id, reason: '', scheduledAt: m.scheduledAt, ideaTitle: m.ideaTitle };
  }

  const unlock = m.scheduledAt;
  const label = unlock
    ? new Date(unlock).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
    : 'the date';
  return {
    locked: true,
    unlockAt: unlock,
    matchId: m.id,
    reason: `Chat unlocks when you are near each other on ${label}. Name and photo stay hidden until then. Backing out without valid proof is a €${CANCELLATION_FINE_EUR} fine (scam proof = €${SCAM_CANCEL_FINE_EUR}).`,
    scheduledAt: m.scheduledAt,
    ideaTitle: m.ideaTitle,
  };
}

export async function cancelScheduledDate(
  userId: string,
  matchId: string,
  reason: string,
  proofUrl?: string
): Promise<{ match: DateMatch; pendingProof: boolean; message: string }> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (m.status !== 'scheduled' && m.status !== 'picking_idea') throw new Error('Nothing to cancel');

  const reasonText = (reason || '').trim().slice(0, 500);
  if (!reasonText) throw new Error('Please say why you cannot make it.');

  const hasProof = Boolean(proofUrl && String(proofUrl).trim());
  const looksLikeExcuse = /sick|ill|emergenc|hospital|doctor|family|death|funeral|notice/i.test(reasonText);
  const hoursUntil =
    m.scheduledAt != null ? (new Date(m.scheduledAt).getTime() - Date.now()) / (60 * 60 * 1000) : 0;
  const earlyCancel = hoursUntil >= CANCEL_FREE_HOURS;
  const other = otherId(m, userId);

  m.cancelledBy = userId;
  m.cancelReason = reasonText;
  m.cancelProofUrl = proofUrl || null;
  m.updatedAt = new Date().toISOString();

  // Doctor's notice / emergency proof → other user must verify (valid = free cancel; invalid = €30 scam fine)
  if (hasProof && looksLikeExcuse) {
    m.status = 'cancel_pending_proof';
    m.cancelProofStatus = 'pending';
    m.fineEur = 0;
    m.finePaidTo = null;
    await writeMatches(matches);
    return {
      match: m,
      pendingProof: true,
      message: `Proof sent to your date partner to verify. If they mark it invalid (scam), you pay a €${SCAM_CANCEL_FINE_EUR} fine to them. Trying to scam costs €${SCAM_CANCEL_FINE_EUR}.`,
    };
  }

  m.status = 'cancelled';
  m.cancelProofStatus = hasProof ? 'accepted' : 'none';

  if (!earlyCancel) {
    m.fineEur = CANCELLATION_FINE_EUR;
    m.finePaidTo = other;
    const { creditUserBalance } = await import('./guideWallet.js');
    await creditUserBalance({
      userId: other,
      amountEur: CANCELLATION_FINE_EUR,
      type: 'date_fine',
      note: `No-show / late cancellation fine from a Date Arena match`,
    });
  }

  await writeMatches(matches);
  await unmatchUser(userId, other);
  await unmatchUser(other, userId);
  return {
    match: m,
    pendingProof: false,
    message: earlyCancel
      ? 'Date cancelled (more than 4 hours ahead — no fine).'
      : `Date cancelled. €${CANCELLATION_FINE_EUR} fine credited to the other person.`,
  };
}

export async function verifyCancelProof(
  userId: string,
  matchId: string,
  valid: boolean
): Promise<{ match: DateMatch; message: string }> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (m.status !== 'cancel_pending_proof' || m.cancelProofStatus !== 'pending') {
    throw new Error('No cancellation proof waiting for you');
  }
  if (m.cancelledBy === userId) throw new Error('You cannot verify your own proof — wait for your date partner');

  const canceller = m.cancelledBy!;
  const other = otherId(m, canceller);
  if (userId !== other) throw new Error('Only the other person can verify this proof');

  m.updatedAt = new Date().toISOString();
  m.status = 'cancelled';

  if (valid) {
    m.cancelProofStatus = 'accepted';
    m.fineEur = 0;
    m.finePaidTo = null;
    await writeMatches(matches);
    await unmatchUser(m.userId1, m.userId2);
    await unmatchUser(m.userId2, m.userId1);
    return {
      match: m,
      message: 'Proof accepted as valid. Date cancelled with no fine.',
    };
  }

  m.cancelProofStatus = 'rejected';
  m.fineEur = SCAM_CANCEL_FINE_EUR;
  m.finePaidTo = other;
  const { creditUserBalance } = await import('./guideWallet.js');
  await creditUserBalance({
    userId: other,
    amountEur: SCAM_CANCEL_FINE_EUR,
    type: 'date_fine',
    note: `Scam / invalid emergency proof fine (€${SCAM_CANCEL_FINE_EUR}) from Date Arena cancel`,
  });
  await writeMatches(matches);
  await unmatchUser(m.userId1, m.userId2);
  await unmatchUser(m.userId2, m.userId1);
  return {
    match: m,
    message: `Proof marked invalid. The canceller owes a €${SCAM_CANCEL_FINE_EUR} scam fine (credited to you). Trying to scam costs €${SCAM_CANCEL_FINE_EUR}.`,
  };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function checkInForDate(
  userId: string,
  matchId: string,
  lat: number,
  lon: number,
  lateNote?: string
): Promise<{
  match: DateMatch;
  revealed: boolean;
  lateNotified: boolean;
  message: string;
}> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (m.status !== 'scheduled') throw new Error('Date is not scheduled');

  const note = (lateNote || '').trim().slice(0, 280) || null;
  const check: DateCheckIn = { lat, lon, at: new Date().toISOString(), lateNote: note };
  if (m.userId1 === userId) m.user1CheckIn = check;
  else m.user2CheckIn = check;

  let revealed = Boolean(m.identityRevealed);
  let lateNotified = false;

  if (m.user1CheckIn && m.user2CheckIn) {
    const d = haversineKm(m.user1CheckIn.lat, m.user1CheckIn.lon, m.user2CheckIn.lat, m.user2CheckIn.lon);
    if (d <= DATE_PROXIMITY_KM) {
      m.identityRevealed = true;
      m.chatUnlocked = true;
      revealed = true;
    }
  }

  // Past scheduled start and not yet revealed → late note notifies the other person
  if (
    note &&
    m.scheduledAt &&
    new Date(m.scheduledAt).getTime() <= Date.now() &&
    !m.identityRevealed
  ) {
    lateNotified = true;
    const other = otherId(m, userId);
    const { sendPushToUser } = await import('../realtime/push.js');
    sendPushToUser(
      other,
      {
        title: 'Date partner update',
        body: `They said: ${note}`,
        data: { type: 'date_late_note', matchId: m.id },
      },
      'matches'
    ).catch(() => {});
  }

  m.updatedAt = new Date().toISOString();
  await writeMatches(matches);

  return {
    match: m,
    revealed,
    lateNotified,
    message: revealed
      ? 'You are near each other — name, photo, and chat are unlocked.'
      : note
        ? 'Location saved. Your partner was notified about the delay.'
        : 'Location saved. Keep moving closer — identity unlocks when you are near each other.',
  };
}

export async function reportHowItsGoing(
  userId: string,
  matchId: string,
  goingWell: boolean,
  wantContinue: boolean,
  reason?: string
): Promise<{ match: DateMatch; recommendGuide: boolean; continueTalking: boolean | null; removed: boolean }> {
  const matches = await readMatches();
  const m = matches.find((x) => x.id === matchId);
  if (!m || (m.userId1 !== userId && m.userId2 !== userId)) throw new Error('Match not found');
  if (m.status !== 'scheduled' && m.status !== 'completed') throw new Error('Date is not ready to review');
  if (m.scheduledAt && !dayReached(m.scheduledAt)) throw new Error('You can review after the date day');

  const why = (reason || '').trim().slice(0, 500);
  if (!wantContinue && why.length < 3) {
    throw new Error('If you do not want to keep chatting, say why — your date partner will see it.');
  }

  if (m.userId1 === userId) {
    m.user1GoingWell = goingWell;
    m.user1Continue = wantContinue;
    m.user1ContinueReason = wantContinue ? null : why;
  } else {
    m.user2GoingWell = goingWell;
    m.user2Continue = wantContinue;
    m.user2ContinueReason = wantContinue ? null : why;
  }
  m.status = 'completed';
  m.updatedAt = new Date().toISOString();

  let removed = false;
  let continueTalking: boolean | null = null;
  if (m.user1Continue !== null && m.user2Continue !== null) {
    continueTalking = m.user1Continue && m.user2Continue;
    if (!continueTalking) {
      await unmatchUser(m.userId1, m.userId2);
      await unmatchUser(m.userId2, m.userId1);
      removed = true;
    } else {
      m.chatUnlocked = true;
      m.identityRevealed = true;
    }
  }
  await writeMatches(matches);

  const mineGoing = m.userId1 === userId ? m.user1GoingWell : m.user2GoingWell;
  return { match: m, recommendGuide: mineGoing === false, continueTalking, removed };
}

function maskCard(card: PublicUserCard | null): PublicUserCard | null {
  if (!card) return null;
  return {
    ...card,
    name: 'Date partner',
    username: 'hidden',
    profilePicture: null,
  };
}

function shouldRevealIdentity(m: DateMatch): boolean {
  return Boolean(m.identityRevealed) || m.status === 'completed' || m.chatUnlocked;
}

export async function listMyMatches(userId: string): Promise<{
  active: Array<{ match: DateMatch; other: PublicUserCard | null }>;
  pending: Array<{ match: DateMatch; other: PublicUserCard | null }>;
  past: Array<{ match: DateMatch; other: PublicUserCard | null }>;
}> {
  const matches = await readMatches();
  // Refresh outdated idea titles (e.g. old "Repair café helper") from catalog
  let dirty = false;
  for (const m of matches) {
    if (!m.ideaId) continue;
    const fresh = getAnyIdeaById(m.ideaId, ideaPool()) || getIdeaById(m.ideaId);
    if (fresh && (m.ideaTitle !== fresh.title || m.ideaDetail !== fresh.detail)) {
      // Only rewrite clearly legacy / non-collaborative titles still stored on old matches
      if (
        /repair café helper|açaí or frozen-yogurt|blood-pressure booth|lost-tourist helper/i.test(
          m.ideaTitle || ''
        )
      ) {
        m.ideaTitle = fresh.title;
        m.ideaDetail = fresh.detail;
        dirty = true;
      }
    }
    if (m.identityRevealed == null) {
      (m as DateMatch).identityRevealed = false;
    }
  }
  if (dirty) await writeMatches(matches);

  const mine = matches.filter((m) => m.userId1 === userId || m.userId2 === userId);
  const wrap = async (m: DateMatch) => {
    const card = await toCard(otherId(m, userId));
    const hide =
      (m.status === 'scheduled' || m.status === 'cancel_pending_proof') && !shouldRevealIdentity(m);
    return { match: m, other: hide ? maskCard(card) : card };
  };
  const active = await Promise.all(
    mine
      .filter((m) =>
        ['awaiting_accept', 'picking_idea', 'scheduled', 'cancel_pending_proof'].includes(m.status)
      )
      .map(wrap)
  );
  const pending = await Promise.all(mine.filter((m) => m.status === 'pending').map(wrap));
  const past = await Promise.all(
    mine.filter((m) => ['completed', 'cancelled', 'declined'].includes(m.status)).slice(-20).map(wrap)
  );
  return { active, pending, past };
}

export async function createPitchOffer(params: {
  fromUserId: string;
  toUserId: string;
  source: 'reject' | 'direct';
  interestId?: string;
}): Promise<PitchOffer> {
  if (params.source === 'direct') {
    const ok = await userHasFeature(params.fromUserId, 'direct_pitch');
    if (!ok) throw new Error('Direct pitch is a Platinum feature');
  } else {
    const ok = await userHasFeature(params.fromUserId, 'pitch_on_reject');
    if (!ok) throw new Error('Pitch after a decline is a Plus feature');
  }
  const pitches = await readPitches();
  const existing = pitches.find(
    (p) =>
      p.fromUserId === params.fromUserId &&
      p.toUserId === params.toUserId &&
      (p.status === 'awaiting_pitch' || p.status === 'pending_review')
  );
  if (existing) return existing;
  const offer: PitchOffer = {
    id: nid(),
    fromUserId: params.fromUserId,
    toUserId: params.toUserId,
    source: params.source,
    interestId: params.interestId,
    text: '',
    status: 'awaiting_pitch',
    createdAt: new Date().toISOString(),
  };
  pitches.push(offer);
  await writePitches(pitches);
  return offer;
}

export async function submitPitchText(userId: string, pitchId: string, text: string): Promise<PitchOffer> {
  const pitches = await readPitches();
  const p = pitches.find((x) => x.id === pitchId);
  if (!p || p.fromUserId !== userId) throw new Error('Pitch not found');
  const body = text.trim().slice(0, 800);
  if (body.length < 12) throw new Error('Write a real pitch (at least a couple of sentences)');
  p.text = body;
  p.status = 'pending_review';
  await writePitches(pitches);
  return p;
}

export async function respondPitch(userId: string, pitchId: string, accept: boolean): Promise<PitchOffer> {
  const pitches = await readPitches();
  const p = pitches.find((x) => x.id === pitchId);
  if (!p || p.toUserId !== userId) throw new Error('Pitch not found');
  if (p.status !== 'pending_review') throw new Error('This pitch is already handled');
  p.status = accept ? 'accepted' : 'rejected';
  p.respondedAt = new Date().toISOString();
  await writePitches(pitches);
  if (accept) {
    await ensureMatchConversation(p.fromUserId, p.toUserId, `${(await getUserById(p.fromUserId))?.name || 'Someone'} pitched and you said yes. Say hi.`);
  }
  return p;
}

export async function pitchesForUser(userId: string): Promise<{
  toWrite: Array<PitchOffer & { other: PublicUserCard | null }>;
  incoming: Array<PitchOffer & { other: PublicUserCard | null }>;
}> {
  const pitches = await readPitches();
  const toWrite = await Promise.all(
    pitches
      .filter((p) => p.fromUserId === userId && p.status === 'awaiting_pitch')
      .map(async (p) => ({ ...p, other: await toCard(p.toUserId) }))
  );
  const incoming = await Promise.all(
    pitches
      .filter((p) => p.toUserId === userId && p.status === 'pending_review')
      .map(async (p) => ({ ...p, other: await toCard(p.fromUserId) }))
  );
  return { toWrite, incoming };
}

export async function summonLawyer(
  clientUserId: string,
  guideUserId: string
): Promise<LawyerSession> {
  const ok = await userHasFeature(clientUserId, 'guide_lawyer');
  if (!ok) throw new Error('Guide hand-pick is a Gold feature');
  const { getGuideByUserId } = await import('./improvement.js');
  const guide = await getGuideByUserId(guideUserId);
  if (!guide?.isActive) throw new Error('That guide is not available');

  const sessions = await readLawyer();
  const open = sessions.find(
    (s) =>
      s.clientUserId === clientUserId &&
      s.guideUserId === guideUserId &&
      (s.status === 'picking' || s.status === 'pitching' || (s.status === 'rejected' && s.lastMessageUntil && new Date(s.lastMessageUntil) > new Date()))
  );
  if (open) return open;

  const session: LawyerSession = {
    id: nid(),
    clientUserId,
    targetUserId: null,
    guideUserId,
    status: 'picking',
    lastMessageUntil: null,
    monthKey: monthKey(),
    payoutCredited: false,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  sessions.push(session);
  await writeLawyer(sessions);
  return session;
}

export async function lawyerPickTarget(guideUserId: string, sessionId: string, targetUserId: string): Promise<LawyerSession> {
  const sessions = await readLawyer();
  const s = sessions.find((x) => x.id === sessionId);
  if (!s || s.guideUserId !== guideUserId) throw new Error('Session not found');
  if (s.status !== 'picking') throw new Error('Already picked');
  if (!targetUserId || targetUserId === s.clientUserId || targetUserId === guideUserId) throw new Error('Pick someone else');
  s.targetUserId = targetUserId;
  s.status = 'pitching';
  s.updatedAt = new Date().toISOString();
  await writeLawyer(sessions);
  return s;
}

export async function lawyerMessage(userId: string, sessionId: string, content: string): Promise<LawyerSession> {
  const sessions = await readLawyer();
  const s = sessions.find((x) => x.id === sessionId);
  if (!s) throw new Error('Session not found');
  const allowed = [s.clientUserId, s.guideUserId, s.targetUserId].filter(Boolean) as string[];
  if (!allowed.includes(userId)) throw new Error('Not in this room');
  if (s.status === 'picking') throw new Error('Wait for the guide to pick someone');
  if (s.status === 'closed' || s.status === 'accepted') throw new Error('This room is closed');
  if (s.status === 'rejected') {
    if (!s.lastMessageUntil || new Date(s.lastMessageUntil) < new Date()) throw new Error('Last messages window closed');
  }
  const text = content.trim().slice(0, 1000);
  if (!text) throw new Error('Write something');
  s.messages.push({ id: nid(), fromUserId: userId, content: text, createdAt: new Date().toISOString() });
  s.updatedAt = new Date().toISOString();
  await writeLawyer(sessions);
  return s;
}

export async function respondLawyer(targetUserId: string, sessionId: string, accept: boolean): Promise<LawyerSession> {
  const sessions = await readLawyer();
  const s = sessions.find((x) => x.id === sessionId);
  if (!s || s.targetUserId !== targetUserId) throw new Error('Session not found');
  if (s.status !== 'pitching') throw new Error('Already decided');
  s.updatedAt = new Date().toISOString();
  if (accept) {
    s.status = 'accepted';
    if (!s.targetUserId) throw new Error('No date picked yet');
    await ensureMatchConversation(
      s.clientUserId,
      s.targetUserId,
      'A guide pitched this date and you both agreed. You are in Communications now.'
    );
  } else {
    s.status = 'rejected';
    s.lastMessageUntil = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  }
  await writeLawyer(sessions);
  return s;
}

export async function closeExpiredLawyerRooms(): Promise<void> {
  const sessions = await readLawyer();
  let changed = false;
  const now = Date.now();
  for (const s of sessions) {
    if (s.status === 'rejected' && s.lastMessageUntil && new Date(s.lastMessageUntil).getTime() < now) {
      s.status = 'closed';
      s.updatedAt = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) await writeLawyer(sessions);
}

export async function lawyerSessionsFor(userId: string): Promise<
  Array<LawyerSession & { client: PublicUserCard | null; target: PublicUserCard | null; guide: PublicUserCard | null }>
> {
  await closeExpiredLawyerRooms();
  const sessions = await readLawyer();
  const mine = sessions.filter(
    (s) =>
      (s.clientUserId === userId || s.targetUserId === userId || s.guideUserId === userId) &&
      (s.status === 'picking' || s.status === 'pitching' || (s.status === 'rejected' && s.lastMessageUntil && new Date(s.lastMessageUntil) > new Date()))
  );
  return Promise.all(
    mine.map(async (s) => ({
      ...s,
      client: await toCard(s.clientUserId),
      target: s.targetUserId ? await toCard(s.targetUserId) : null,
      guide: await toCard(s.guideUserId),
    }))
  );
}

export async function settleGuideLawyerCuts(): Promise<number> {
  const sessions = await readLawyer();
  const now = new Date();
  const thisMonth = monthKey(now);
  const { creditUserBalance } = await import('./guideWallet.js');
  let credited = 0;
  const byGuideMonth = new Map<string, LawyerSession[]>();
  for (const s of sessions) {
    if (s.payoutCredited) continue;
    if (s.monthKey >= thisMonth) continue;
    if (s.status === 'pitching' || s.status === 'picking') continue;
    const key = `${s.guideUserId}:${s.monthKey}`;
    const list = byGuideMonth.get(key) || [];
    list.push(s);
    byGuideMonth.set(key, list);
  }
  for (const [, list] of byGuideMonth) {
    const clients = new Set(list.map((s) => s.clientUserId));
    const cut = Math.round(GOLD_PLAN_PRICE_EUR * (GUIDE_LAWYER_CUT_PERCENT / 100) * clients.size * 100) / 100;
    const guideUserId = list[0].guideUserId;
    await creditUserBalance({
      userId: guideUserId,
      amountEur: cut,
      type: 'lawyer_cut',
      note: `Date Arena lawyer cut for ${list[0].monthKey} (${clients.size} Gold client${clients.size === 1 ? '' : 's'})`,
    });
    for (const s of list) s.payoutCredited = true;
    credited += cut;
  }
  await writeLawyer(sessions);
  return credited;
}

export async function canSearchOtherCountries(userId: string): Promise<boolean> {
  return userHasFeature(userId, 'unlimited_countries');
}

export async function assertCountrySearchAllowed(userId: string, requestedCountry: string): Promise<void> {
  const unlimited = await canSearchOtherCountries(userId);
  if (unlimited) return;
  const me = await getUserById(userId);
  const mine = (me?.country || '').trim().toLowerCase();
  const want = (requestedCountry || '').trim().toLowerCase();
  if (!want) return;
  if (mine && want && mine !== want) {
    const err: Error & { code?: string } = new Error(
      'Searching other countries is a Plus feature. Upgrade in Settings → Premium.'
    );
    err.code = 'PLUS_REQUIRED';
    throw err;
  }
}

export async function lawyerPickCandidates(guideUserId: string, clientUserId: string): Promise<PublicUserCard[]> {
  const me = await getUserById(clientUserId);
  if (!me) return [];
  const blocked = new Set([...(me.blockedUsers || []), ...(me.unmatchedUsers || []), clientUserId, guideUserId]);
  const users = await getAllUsers();
  const out: PublicUserCard[] = [];
  for (const u of users) {
    if (blocked.has(u.id)) continue;
    if ((u.blockedUsers || []).includes(clientUserId)) continue;
    if (u.relationshipStatus === 'In a relationship') continue;
    const card = await toCard(u.id);
    if (card) out.push(card);
    if (out.length >= 40) break;
  }
  return out;
}
export async function directPitchCandidates(userId: string): Promise<PublicUserCard[]> {
  const ok = await userHasFeature(userId, 'direct_pitch');
  if (!ok) throw new Error('Direct pitch is a Platinum feature');
  const me = await getUserById(userId);
  if (!me) return [];
  const blocked = new Set([...(me.blockedUsers || []), ...(me.unmatchedUsers || [])]);
  const users = await getAllUsers();
  const out: PublicUserCard[] = [];
  for (const u of users) {
    if (u.id === userId || blocked.has(u.id)) continue;
    if ((u.blockedUsers || []).includes(userId)) continue;
    if (u.relationshipStatus === 'In a relationship') continue;
    const card = await toCard(u.id);
    if (card) out.push(card);
    if (out.length >= 40) break;
  }
  return out;
}

export async function maybeOfferPitchOnReject(fromUserId: string, toUserId: string, interestId?: string): Promise<PitchOffer | null> {
  const ok = await userHasFeature(fromUserId, 'pitch_on_reject');
  if (!ok) return null;
  return createPitchOffer({ fromUserId, toUserId, source: 'reject', interestId });
}

/**
 * Real-app rule: men 25–35 who did NOT pick top life-check tiers
 * (established / wealthy) get occasional auto Date Arena pairs with women 18–20 or 33–55.
 * Both must still confirm free slots; chat stays locked until the date day.
 */
export async function maybeAutoArenaDateForBuildingMan(userId: string): Promise<DateMatch | null> {
  const me = await getUserById(userId);
  if (!me) return null;
  const age = typeof me.age === 'number' ? me.age : null;
  const gender = (me.gender || '').toLowerCase();
  if (!(gender === 'male' || gender === 'm')) return null;
  if (age == null || age < 25 || age > 35) return null;
  if (hasTopLifeTier(me)) return null;

  const quota = await canStartMoreArenaDates(userId);
  if (!quota.ok) return null;

  const matches = await readMatches();
  const active = matches.find(
    (m) =>
      (m.userId1 === userId || m.userId2 === userId) &&
      ['pending', 'awaiting_accept', 'picking_idea', 'scheduled', 'proposed'].includes(m.status)
  );
  if (active) return null;

  // Don't spam — at most one auto-offer every ~3 days
  const recentAuto = matches
    .filter((m) => (m.userId1 === userId || m.userId2 === userId) && m.lookingFor?.includes('__auto_band'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (recentAuto && Date.now() - new Date(recentAuto.createdAt).getTime() < 3 * 24 * 60 * 60 * 1000) {
    return null;
  }

  const looking = await getSavedLookingFor(userId);
  const users = await getAllUsers();
  const blocked = new Set([...(me.blockedUsers || []), ...(me.unmatchedUsers || [])]);
  const band = users.filter((u) => {
    if (u.id === userId || blocked.has(u.id)) return false;
    const g = (u.gender || '').toLowerCase();
    if (!(g === 'female' || g === 'f')) return false;
    const a = typeof u.age === 'number' ? u.age : null;
    if (a == null) return false;
    const young = a >= 18 && a <= 20;
    const mature = a >= 33 && a <= 55;
    if (!young && !mature) return false;
    if (u.relationshipStatus === 'In a relationship') return false;
    if ((u.blockedUsers || []).includes(userId)) return false;
    // Date Arena: never auto-pair across countries
    if (!locationFitsDateSearch('country', me, u)) return false;
    return true;
  });
  if (!band.length) return null;
  const other = band[Math.floor(Math.random() * band.length)];
  const travel = computeTravelGap(me, other);

  const m: DateMatch = {
    id: nid(),
    userId1: userId,
    userId2: other.id,
    lookingFor: [...(looking.length ? looking : ['see_where_it_goes']), '__auto_band'],
    status: 'pending',
    interest1: await computeInterestLevel(userId),
    interest2: await computeInterestLevel(other.id),
    user1Accepted: false,
    user2Accepted: false,
    user1FreeSlots: [],
    user2FreeSlots: [],
    agreedSlot: null,
    ideaId: null,
    ideaTitle: null,
    ideaDetail: null,
    ideaCategory: null,
    scheduledAt: null,
    chatUnlocked: false,
    identityRevealed: false,
    user1CheckIn: null,
    user2CheckIn: null,
    user1Continue: null,
    user2Continue: null,
    user1GoingWell: null,
    user2GoingWell: null,
    user1ContinueReason: null,
    user2ContinueReason: null,
    cancelledBy: null,
    cancelReason: null,
    cancelProofUrl: null,
    cancelProofStatus: 'none',
    finePaidTo: null,
    fineEur: 0,
    distanceKm: travel.distanceKm,
    sameCity: travel.sameCity,
    travelFar: travel.travelFar,
    meetingCity: travel.meetingCity,
    user1TravelOk: travel.travelFar ? null : true,
    user2TravelOk: travel.travelFar ? null : true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  matches.push(m);
  await writeMatches(matches);
  return m;
}


export { sameCalendarDay, LOOKING_FOR_OPTIONS, DATE_IDEAS };
