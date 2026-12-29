import { getAllUsers, getUserById, type User } from './user.js';
import { accountIsPaused } from './user.js';
import {
  decorateDiscoveryUser,
  discoveryScore,
  isVerifiedUser,
  matchesDiscoveryFilters,
  normalizeRelationshipIntent,
} from './connectionMechanics.js';
import { listGreenFlags } from './productExtras.js';
import { getEventsForUser } from './events.js';

type RankableUser = Omit<User, 'password' | 'resetToken' | 'resetTokenExpiry'>;

export type DealbreakerId = 'intent' | 'smoking' | 'drinking' | 'kids' | 'verified';

const DEALBREAKERS: DealbreakerId[] = ['intent', 'smoking', 'drinking', 'kids', 'verified'];

export function normalizeDealbreakers(value: unknown): DealbreakerId[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(String).filter((id): id is DealbreakerId => DEALBREAKERS.includes(id as DealbreakerId)))].slice(0, 3);
}

export function freeTonightActive(user: Pick<RankableUser, 'freeTonightUntil'> | null | undefined): boolean {
  if (!user?.freeTonightUntil) return false;
  return new Date(user.freeTonightUntil).getTime() > Date.now();
}

export function passesDealbreakers(viewer: RankableUser, candidate: RankableUser): boolean {
  const bars = normalizeDealbreakers(viewer.dealbreakers);
  if (bars.includes('verified') && !isVerifiedUser(candidate)) return false;
  if (bars.includes('intent')) {
    const mine = normalizeRelationshipIntent(viewer.relationshipIntent);
    const theirs = normalizeRelationshipIntent(candidate.relationshipIntent);
    if (mine && theirs && mine !== theirs) return false;
  }
  if (bars.includes('smoking') && candidate.smoking === 'yes') return false;
  if (bars.includes('drinking') && candidate.drinking === 'yes') return false;
  if (bars.includes('kids') && candidate.hasKids === 'yes') return false;
  const theirs = normalizeDealbreakers(candidate.dealbreakers);
  if (theirs.includes('verified') && !isVerifiedUser(viewer)) return false;
  if (theirs.includes('intent')) {
    const mine = normalizeRelationshipIntent(viewer.relationshipIntent);
    const other = normalizeRelationshipIntent(candidate.relationshipIntent);
    if (mine && other && mine !== other) return false;
  }
  if (theirs.includes('smoking') && viewer.smoking === 'yes') return false;
  if (theirs.includes('drinking') && viewer.drinking === 'yes') return false;
  if (theirs.includes('kids') && viewer.hasKids === 'yes') return false;
  return true;
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9à-ÿ]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);
}

function haystack(user: RankableUser): string {
  return [
    user.name,
    user.bio,
    user.occupation,
    user.education,
    user.city,
    user.country,
    user.relationshipIntent,
    ...(user.interests || []),
    ...(user.dateLookingFor || []),
    user.voicePrompt?.promptText,
    user.freeTonightActivity,
    user.smoking,
    user.drinking,
    user.hasKids,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export async function vibeScore(viewer: RankableUser, candidate: RankableUser, query: string, seed?: RankableUser | null): Promise<number> {
  const qTokens = tokens(query);
  const text = haystack(candidate);
  let score = await discoveryScore(candidate);
  for (const token of qTokens) {
    if (text.includes(token)) score += 18;
  }
  const viewerInterests = new Set((viewer.interests || []).map((i) => i.toLowerCase()));
  const seedInterests = new Set((seed?.interests || viewer.interests || []).map((i) => i.toLowerCase()));
  for (const interest of candidate.interests || []) {
    if (viewerInterests.has(interest.toLowerCase())) score += 10;
    if (seedInterests.has(interest.toLowerCase())) score += 14;
  }
  if (viewer.relationshipIntent && viewer.relationshipIntent === candidate.relationshipIntent) score += 12;
  if (seed?.relationshipIntent && seed.relationshipIntent === candidate.relationshipIntent) score += 10;
  if (viewer.city && candidate.city && viewer.city.toLowerCase() === candidate.city.toLowerCase()) score += 8;
  if (freeTonightActive(candidate)) score += 6;
  if (isVerifiedUser(candidate)) score += 4;
  return score;
}

async function sharedContext(viewer: RankableUser, candidate: RankableUser): Promise<string[]> {
  const badges: string[] = [];
  if (viewer.city && candidate.city && viewer.city.toLowerCase() === candidate.city.toLowerCase()) {
    badges.push(`You both hang out in ${candidate.city}`);
  }
  try {
    const [mine, theirs] = await Promise.all([getEventsForUser(String(viewer.id)), getEventsForUser(String(candidate.id))]);
    const theirIds = new Set(theirs.map((e) => e.id));
    const shared = mine.filter((e) => theirIds.has(e.id)).length;
    if (shared > 0) badges.push(`${shared} shared local event${shared === 1 ? '' : 's'}`);
  } catch {
    /* Events stay optional. */
  }
  return badges.slice(0, 2);
}

export async function decorateVibeUser(viewer: RankableUser, candidate: RankableUser) {
  const base = await decorateDiscoveryUser(String(viewer.id), {
    id: String(candidate.id),
    name: candidate.name,
    username: candidate.username,
    profilePicture: candidate.profilePicture ?? null,
    city: candidate.city,
    country: candidate.country,
    bio: candidate.bio,
    interests: candidate.interests || [],
  }, candidate);
  const flags = await listGreenFlags(String(candidate.id));
  return {
    ...base,
    freeTonight: freeTonightActive(candidate),
    freeTonightActivity: freeTonightActive(candidate) ? candidate.freeTonightActivity || 'Coffee' : null,
    greenFlags: flags.map((f) => ({ friendName: f.friendName, note: f.note })),
    sharedContext: await sharedContext(viewer, candidate),
    smoking: candidate.smoking ?? null,
    drinking: candidate.drinking ?? null,
    hasKids: candidate.hasKids ?? null,
  };
}

export async function rankVibeQueue(viewerId: string, query: string, seedUserId?: string | null) {
  const viewer = await getUserById(viewerId);
  if (!viewer) return { query, users: [] as Awaited<ReturnType<typeof decorateVibeUser>>[] };
  const seed = seedUserId ? await getUserById(seedUserId) : null;
  const q = query.trim() || (seed ? [...(seed.interests || []), seed.relationshipIntent, seed.city].filter(Boolean).join(' ') : '');
  const users = await getAllUsers();
  const { shouldHideFromDiscovery, shouldDeprioritize } = await import('./circlePrivacy.js');
  const eligible = [];
  for (const candidate of users) {
    if (String(candidate.id) === String(viewerId)) continue;
    if (accountIsPaused(candidate)) continue;
    if ((viewer.blockedUsers || []).includes(String(candidate.id))) continue;
    if (!matchesDiscoveryFilters(viewer, candidate, {})) continue;
    if (!passesDealbreakers(viewer, candidate)) continue;
    if (await shouldHideFromDiscovery(viewer, candidate)) continue;
    const viewerMode = viewer.connectionMode === 'growth' || viewer.connectionMode === 'both' ? viewer.connectionMode : 'dating';
    const otherMode = candidate.connectionMode === 'growth' || candidate.connectionMode === 'both' ? candidate.connectionMode : 'dating';
    if (viewerMode === 'dating' && otherMode === 'growth') continue;
    if (viewerMode === 'growth' && otherMode === 'dating') continue;
    eligible.push(candidate);
  }
  const scored = await Promise.all(
    eligible.map(async (candidate) => {
      let score = await vibeScore(viewer, candidate, q, seed);
      if (await shouldDeprioritize(viewer, candidate)) score -= 40;
      return { candidate, score };
    })
  );
  const ranked = scored.sort((a, b) => b.score - a.score).slice(0, 24);
  const decorated = await Promise.all(ranked.map((row) => decorateVibeUser(viewer, row.candidate)));
  return { query: q, users: decorated };
}

const DJ_THEMES = [
  {
    id: 'coffee',
    title: 'Sunday coffee pace',
    pivot: 'More spontaneous',
    line: (n: number, city: string) =>
      `Since coffee walks keep showing up around you, here ${n === 1 ? 'is' : 'are'} ${n} ${n === 1 ? 'person' : 'people'}${city ? ` near ${city}` : ''} who share that easy pace.`,
  },
  {
    id: 'values',
    title: 'Values first',
    pivot: 'Serious relationship focus',
    line: (n: number) =>
      `Switching up the vibe — here ${n === 1 ? 'is' : 'are'} ${n} ${n === 1 ? 'person' : 'people'} whose relationship intention lines up with yours, even if they sit outside your usual search.`,
  },
  {
    id: 'tonight',
    title: 'Close by tonight',
    pivot: 'Close by tonight',
    line: (n: number, city: string) =>
      `If you want something simple soon, here ${n === 1 ? 'is' : 'are'} ${n} ${n === 1 ? 'person' : 'people'}${city ? ` around ${city}` : ''} who look free for a short public meetup.`,
  },
] as const;

async function spokenDjLine(fallback: string, viewer: RankableUser, title: string, names: string[]): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return fallback;
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_GUIDE_MODEL || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 90,
        messages: [
          {
            role: 'system',
            content:
              'You are the Hook Up Matchmaker DJ. Speak in 1-2 warm sentences explaining why this mini-set fits the listener. No lists, no hashtags, no "as an AI".',
          },
          {
            role: 'user',
            content: `Theme: ${title}. City: ${viewer.city || 'unknown'}. Intent: ${viewer.relationshipIntent || 'open'}. Interests: ${(viewer.interests || []).slice(0, 6).join(', ') || 'none listed'}. People: ${names.join(', ') || 'a few nearby profiles'}.`,
          },
        ],
      }),
    });
    if (!res.ok) return fallback;
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = String(json.choices?.[0]?.message?.content || '').trim();
    return text || fallback;
  } catch {
    return fallback;
  }
}

export async function curateDjSet(viewerId: string, pivot?: string | null) {
  const viewer = await getUserById(viewerId);
  if (!viewer) return null;
  const theme =
    DJ_THEMES.find((t) => pivot && t.pivot.toLowerCase() === pivot.toLowerCase()) ||
    DJ_THEMES.find((t) => pivot && t.id === pivot) ||
    DJ_THEMES[Math.floor(Date.now() / 60000) % DJ_THEMES.length];
  const query =
    theme.id === 'coffee'
      ? 'coffee walk brunch bookstore'
      : theme.id === 'tonight'
        ? `${viewer.city || ''} tonight coffee walk drink`
        : `${viewer.relationshipIntent || 'long_term'} values`;
  const ranked = await rankVibeQueue(viewerId, query);
  let pool = ranked.users;
  if (theme.id === 'tonight') {
    const free = pool.filter((u) => u.freeTonight);
    if (free.length >= 3) pool = free;
  }
  if (theme.id === 'values') {
    pool = [...pool].sort((a, b) => Number(b.relationshipIntent === viewer.relationshipIntent) - Number(a.relationshipIntent === viewer.relationshipIntent));
  }
  const picks = pool.slice(0, 5);
  const count = Math.min(5, Math.max(3, picks.length)) || picks.length;
  const set = picks.slice(0, count || picks.length);
  const fallback = theme.line(set.length, viewer.city || '');
  return {
    theme: theme.id,
    title: theme.title,
    commentary: await spokenDjLine(fallback, viewer, theme.title, set.map((u) => u.name)),
    nextPivots: DJ_THEMES.map((t) => t.pivot),
    users: set,
  };
}
