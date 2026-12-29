import { getAllUsers, getUserById } from './user.js';
import type { CirclePerson } from './circlePrivacy.js';
import { shouldDeprioritize, shouldHideFromDiscovery } from './circlePrivacy.js';
import { accountIsPaused } from './user.js';

export const LIFE_CHAPTERS = [
  'exploring_socializing',
  'career_family',
  'single_parent',
  'empty_nester',
  'active_retiree',
  'companionship_lat',
  'gentle_pace',
] as const;

export type LifeChapter = (typeof LIFE_CHAPTERS)[number];
export type ConnectionMode = 'dating' | 'growth' | 'both';

export const LIFE_CHAPTER_LABELS: Record<LifeChapter, string> = {
  exploring_socializing: 'Exploring & Socializing',
  career_family: 'Career & Family Building',
  single_parent: 'Single Parent Schedule-Aware',
  empty_nester: 'Empty Nester / Reinventing',
  active_retiree: 'Active Retiree',
  companionship_lat: 'Companionship / Living Apart Together',
  gentle_pace: 'Gentle Pace / Widowed',
};

function tokens(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map((item) => String(item || '').trim()).filter(Boolean))].slice(0, 8);
}

export function normalizeConnectionMode(value: unknown): ConnectionMode {
  return value === 'growth' || value === 'both' ? value : 'dating';
}

export function normalizeLifeChapters(value: unknown): LifeChapter[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(String).filter((id): id is LifeChapter => LIFE_CHAPTERS.includes(id as LifeChapter)))].slice(0, 4);
}

export function growthHelpBanner(viewer: CirclePerson, candidate: CirclePerson): string | null {
  const myGoals = tokens(viewer.growthGoals);
  const theirGoals = tokens(candidate.growthGoals);
  const myHelp = tokens(viewer.growthCanHelp).map((s) => s.toLowerCase());
  const theirHelp = tokens(candidate.growthCanHelp).map((s) => s.toLowerCase());
  const myNeed = tokens(viewer.growthNeedsHelp);
  const theirNeed = tokens(candidate.growthNeedsHelp);
  const sharedGoal = myGoals.find((goal) => theirGoals.some((other) => other.toLowerCase() === goal.toLowerCase()));
  if (sharedGoal) {
    return `You both care about ${sharedGoal} — peer accountability is a natural fit.`;
  }
  const theyNeed = theirNeed.find((need) => myHelp.includes(need.toLowerCase()));
  if (theyNeed) {
    return `You can help with ${theyNeed} • ${candidate.name} is looking for that support.`;
  }
  const iNeed = myNeed.find((need) => theirHelp.includes(need.toLowerCase()));
  if (iNeed) {
    return `${candidate.name} can help with ${iNeed} • you asked for that support.`;
  }
  return null;
}

export function growthMatchScore(viewer: CirclePerson, candidate: CirclePerson): number {
  let score = 0;
  const myGoals = new Set(tokens(viewer.growthGoals).map((s) => s.toLowerCase()));
  const theirGoals = tokens(candidate.growthGoals).map((s) => s.toLowerCase());
  for (const goal of theirGoals) if (myGoals.has(goal)) score += 30;
  const myHelp = new Set(tokens(viewer.growthCanHelp).map((s) => s.toLowerCase()));
  const theirNeed = tokens(candidate.growthNeedsHelp).map((s) => s.toLowerCase());
  for (const need of theirNeed) if (myHelp.has(need)) score += 25;
  const theirHelp = new Set(tokens(candidate.growthCanHelp).map((s) => s.toLowerCase()));
  const myNeed = tokens(viewer.growthNeedsHelp).map((s) => s.toLowerCase());
  for (const need of myNeed) if (theirHelp.has(need)) score += 25;
  const myChapters = new Set(normalizeLifeChapters(viewer.lifeChapters));
  for (const chapter of normalizeLifeChapters(candidate.lifeChapters)) {
    if (myChapters.has(chapter)) score += 10;
  }
  return score;
}

export async function rankGrowthAllies(viewerId: string) {
  const viewer = await getUserById(viewerId);
  if (!viewer) return [];
  const users = await getAllUsers();
  const rows = [];
  for (const candidate of users) {
    if (String(candidate.id) === String(viewerId)) continue;
    if (accountIsPaused(candidate)) continue;
    if ((viewer.blockedUsers || []).includes(String(candidate.id))) continue;
    if (await shouldHideFromDiscovery(viewer, candidate)) continue;
    const mode = normalizeConnectionMode(candidate.connectionMode);
    if (mode === 'dating') continue;
    const score = growthMatchScore(viewer, candidate);
    if (score <= 0) continue;
    const deprioritized = await shouldDeprioritize(viewer, candidate);
    rows.push({
      id: candidate.id,
      name: candidate.name,
      username: candidate.username,
      profilePicture: candidate.profilePicture,
      city: candidate.city || null,
      growthGoals: tokens(candidate.growthGoals),
      growthCanHelp: tokens(candidate.growthCanHelp),
      growthNeedsHelp: tokens(candidate.growthNeedsHelp),
      lifeChapters: normalizeLifeChapters(candidate.lifeChapters),
      helpBanner: growthHelpBanner(viewer, candidate),
      score: deprioritized ? score - 40 : score,
    });
  }
  return rows.sort((a, b) => b.score - a.score).slice(0, 24);
}

export const GROWTH_ICEBREAKERS = [
  { id: 'goal', label: 'Set a Shared 7-Day Goal', text: 'Want to set a shared 7-day goal and check in with each other?' },
  { id: 'experience', label: 'Ask About Their Experience', text: 'I would love to hear how you got started with this goal.' },
  { id: 'session', label: 'Plan a Study / Coffee / Workout Session', text: 'Would you like to plan a short study, coffee, or workout session?' },
] as const;
