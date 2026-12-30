import { randomUUID } from 'crypto';
import { runWithSystem } from '../../db/context.js';
import { sendPushToUser } from '../../realtime/push.js';
import { askSocialGuide } from './aiGuide.js';
import {
  deleteGlowupForUser,
  listActivityPlans,
  listGlowupChallenges,
  saveActivityPlan,
  saveGlowupChallenge,
  type ActivityPlan,
  type GlowupChallenge,
  type GlowupVote,
} from './glowupStore.js';
import { ACTIVITY_IDEAS } from './activitiesCatalog.js';

export interface GlowupPublic {
  id: string;
  role: 'from' | 'to';
  otherUserId: string;
  status: GlowupChallenge['status'];
  mySuggestions: string[];
  theirSuggestions: string[];
  myVote: GlowupVote | null;
  verdictReady: boolean;
  matched: boolean | null;
  makeoverGuide: string | null;
  createdAt: string;
}

function cleanSuggestions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))].slice(0, 12);
}

function toPublic(challenge: GlowupChallenge, userId: string): GlowupPublic {
  const role = challenge.fromUserId === userId ? 'from' : 'to';
  const bothVoted = Boolean(challenge.fromVote && challenge.toVote);
  return {
    id: challenge.id,
    role,
    otherUserId: role === 'from' ? challenge.toUserId : challenge.fromUserId,
    status: challenge.status,
    mySuggestions: role === 'from' ? challenge.fromSuggestions : challenge.toSuggestions,
    theirSuggestions: role === 'from' ? challenge.toSuggestions : challenge.fromSuggestions,
    myVote: role === 'from' ? challenge.fromVote : challenge.toVote,
    verdictReady: challenge.status === 'verdict' || challenge.status === 'matched' || challenge.status === 'passed',
    matched: bothVoted ? challenge.fromVote === 'match' && challenge.toVote === 'match' : null,
    makeoverGuide: challenge.makeoverGuide,
    createdAt: challenge.createdAt,
  };
}

async function getChallenge(id: string): Promise<GlowupChallenge> {
  const found = (await listGlowupChallenges()).find((row) => row.id === id);
  if (!found) throw new Error('Glow-up challenge not found.');
  return found;
}

function assertMember(challenge: GlowupChallenge, userId: string) {
  if (challenge.fromUserId !== userId && challenge.toUserId !== userId) {
    throw new Error('Not part of this glow-up challenge.');
  }
}

export async function listGlowupForUser(userId: string): Promise<GlowupPublic[]> {
  return runWithSystem(async () => {
    const rows = await listGlowupChallenges();
    return rows.filter((row) => row.fromUserId === userId || row.toUserId === userId).map((row) => toPublic(row, userId));
  });
}

export async function createGlowupChallenge(userId: string, toUserId: string, suggestions: unknown): Promise<GlowupPublic> {
  return runWithSystem(async () => {
    const target = String(toUserId || '').trim();
    if (!target || target === userId) throw new Error('Choose another person for the glow-up date.');
    const existing = (await listGlowupChallenges()).find(
      (row) =>
        ((row.fromUserId === userId && row.toUserId === target) || (row.fromUserId === target && row.toUserId === userId)) &&
        !['declined', 'passed', 'matched'].includes(row.status)
    );
    if (existing) return toPublic(existing, userId);
    const challenge: GlowupChallenge = {
      id: randomUUID(),
      fromUserId: userId,
      toUserId: target,
      status: 'pending',
      fromSuggestions: cleanSuggestions(suggestions),
      toSuggestions: [],
      fromVote: null,
      toVote: null,
      makeoverGuide: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveGlowupChallenge(challenge);
    await sendPushToUser(
      target,
      {
        title: 'Someone sees potential in you for a Glow-Up Date!',
        body: 'Open Glow-Up Dates to accept the challenge or pass.',
        data: { type: 'glowup_invite', challengeId: challenge.id },
      },
      'matches'
    ).catch(() => undefined);
    return toPublic(challenge, userId);
  });
}

export async function respondGlowup(userId: string, id: string, accept: boolean): Promise<GlowupPublic> {
  return runWithSystem(async () => {
    const challenge = await getChallenge(id);
    if (challenge.toUserId !== userId) throw new Error('Only the invited person can respond.');
    if (challenge.status !== 'pending') return toPublic(challenge, userId);
    challenge.status = accept ? 'accepted' : 'declined';
    await saveGlowupChallenge(challenge);
    return toPublic(challenge, userId);
  });
}

export async function addGlowupSuggestions(userId: string, id: string, suggestions: unknown): Promise<GlowupPublic> {
  return runWithSystem(async () => {
    const challenge = await getChallenge(id);
    assertMember(challenge, userId);
    const next = cleanSuggestions(suggestions);
    if (challenge.fromUserId === userId) challenge.fromSuggestions = next;
    else challenge.toSuggestions = next;
    if (challenge.status === 'accepted') challenge.status = 'dating';
    await saveGlowupChallenge(challenge);
    return toPublic(challenge, userId);
  });
}

export async function buildMakeoverGuide(userId: string, id: string): Promise<GlowupPublic> {
  return runWithSystem(async () => {
    const challenge = await getChallenge(id);
    assertMember(challenge, userId);
    if (!['accepted', 'dating', 'verdict'].includes(challenge.status)) {
      throw new Error('Accept the glow-up challenge first.');
    }
    const ideas = [...challenge.fromSuggestions, ...challenge.toSuggestions].join(', ') || 'wardrobe refresh, grooming, trying a new social spot';
    const result = await askSocialGuide({
      message: `Plan a budget-friendly Shopping and Makeover Date. Suggested changes: ${ideas}. Suggest outfits, styling ideas, and local shopping or activity spots they can do together.`,
      makeover: true,
    });
    challenge.makeoverGuide = result.reply;
    if (challenge.status === 'accepted') challenge.status = 'dating';
    await saveGlowupChallenge(challenge);
    return toPublic(challenge, userId);
  });
}

export async function completeGlowupDate(userId: string, id: string): Promise<GlowupPublic> {
  return runWithSystem(async () => {
    const challenge = await getChallenge(id);
    assertMember(challenge, userId);
    if (!['accepted', 'dating'].includes(challenge.status)) return toPublic(challenge, userId);
    challenge.status = 'verdict';
    await saveGlowupChallenge(challenge);
    return toPublic(challenge, userId);
  });
}

export async function voteGlowup(userId: string, id: string, vote: unknown): Promise<GlowupPublic> {
  return runWithSystem(async () => {
    const challenge = await getChallenge(id);
    assertMember(challenge, userId);
    if (challenge.status !== 'verdict' && challenge.status !== 'matched' && challenge.status !== 'passed') {
      throw new Error('Finish the shopping date before voting.');
    }
    const nextVote: GlowupVote = vote === 'match' ? 'match' : 'pass';
    if (challenge.fromUserId === userId) challenge.fromVote = nextVote;
    else challenge.toVote = nextVote;
    if (challenge.fromVote && challenge.toVote) {
      challenge.status = challenge.fromVote === 'match' && challenge.toVote === 'match' ? 'matched' : 'passed';
    }
    await saveGlowupChallenge(challenge);
    return toPublic(challenge, userId);
  });
}

export async function listSavedActivityPlans(userId: string): Promise<ActivityPlan[]> {
  return runWithSystem(async () => listActivityPlans(userId));
}

export async function saveIdeaPlan(userId: string, ideaId: string): Promise<ActivityPlan> {
  return runWithSystem(async () => {
    const idea = ACTIVITY_IDEAS.find((row) => row.id === ideaId);
    if (!idea) throw new Error('Activity idea not found.');
    return saveActivityPlan({
      id: randomUUID(),
      userId,
      ideaId: idea.id,
      title: idea.title,
      category: idea.category,
      budget: idea.budget,
      createdAt: new Date().toISOString(),
    });
  });
}

export async function deleteGlowupDataForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    await deleteGlowupForUser(userId);
  });
}
