import type { ActivityIdea, GlowupPublic, RadarNearbyHit, RadarPublicProfile, RadarScanResult } from './types';
import { DEMO_ACTIVITIES, DEMO_PROFILES, EMPTY_DEMO_RADAR, demoCoachReply, type DemoProfile } from './demoCatalog';

type Listener = () => void;

interface DemoPlan {
  id: string;
  ideaId: string;
  title: string;
  category: string;
  budget: string;
  createdAt: string;
}

interface DemoGlowup extends GlowupPublic {
  fromUserId: string;
  toUserId: string;
  fromSuggestions: string[];
  toSuggestions: string[];
  fromVote: 'match' | 'pass' | null;
  toVote: 'match' | 'pass' | null;
}

interface DemoState {
  profiles: DemoProfile[];
  passedIds: string[];
  radar: RadarPublicProfile;
  nearby: RadarNearbyHit | null;
  challenges: DemoGlowup[];
  plans: DemoPlan[];
}

const listeners = new Set<Listener>();
let demoOn = false;
let state: DemoState = emptyState();

function emptyState(): DemoState {
  return {
    profiles: DEMO_PROFILES.map((row) => ({ ...row })),
    passedIds: [],
    radar: { ...EMPTY_DEMO_RADAR },
    nearby: null,
    challenges: [],
    plans: [],
  };
}

function emit() {
  listeners.forEach((fn) => fn());
}

function toPublic(row: DemoGlowup): GlowupPublic {
  const bothVoted = Boolean(row.fromVote && row.toVote);
  return {
    id: row.id,
    role: 'from',
    otherUserId: row.toUserId,
    status: row.status,
    mySuggestions: row.fromSuggestions,
    theirSuggestions: row.toSuggestions,
    myVote: row.fromVote,
    verdictReady: row.status === 'verdict' || row.status === 'matched' || row.status === 'passed',
    matched: bothVoted ? row.fromVote === 'match' && row.toVote === 'match' : null,
    makeoverGuide: row.makeoverGuide,
    createdAt: row.createdAt,
  };
}

export function isDemoMode(): boolean {
  return demoOn;
}

export function subscribeDemo(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function enableDemoMode(): void {
  demoOn = true;
  state = emptyState();
  emit();
}

export function resetDemoMode(): void {
  if (!demoOn) enableDemoMode();
  else {
    state = emptyState();
    emit();
  }
}

export function disableDemoMode(): void {
  demoOn = false;
  state = emptyState();
  emit();
}

export function demoProfiles(): DemoProfile[] {
  return state.profiles.filter((row) => !state.passedIds.includes(row.id));
}

export function demoPassProfile(id: string): void {
  if (!state.passedIds.includes(id)) state.passedIds.push(id);
  emit();
}

export const demoAPI = {
  getRadar: async () => ({ ...state.radar }),
  saveRadar: async (payload: Partial<RadarPublicProfile>) => {
    state.radar = { ...state.radar, ...payload, locationFresh: true };
    if (!state.radar.optedIn) {
      state.radar.ghostMode = false;
      state.nearby = null;
    }
    emit();
    return { ...state.radar };
  },
  pingLocation: async (_lat?: number, _lon?: number) => {
    state.radar = { ...state.radar, locationFresh: true };
    return { ...state.radar };
  },
  activities: async (category?: string, budget?: string): Promise<ActivityIdea[]> =>
    DEMO_ACTIVITIES.filter((idea) => (!category || idea.category === category) && (!budget || idea.budget === budget)),
  scan: async (): Promise<RadarScanResult> => ({
    optedIn: state.radar.optedIn,
    ghostMode: state.radar.ghostMode,
    nearby: state.radar.optedIn && !state.radar.ghostMode ? state.nearby : null,
  }),
  simulateNearby: async (): Promise<RadarScanResult> => {
    state.radar = { ...state.radar, optedIn: true, ghostMode: false, locationFresh: true };
    state.nearby = {
      nearby: true,
      zoneLabel: 'within 50m',
      compass: 'NE',
      bearingDeg: 45,
      hint: 'A demo mutual type match is in this 50m zone.',
    };
    emit();
    return demoAPI.scan();
  },
  listGlowup: async () => state.challenges.map(toPublic),
  createGlowup: async (toUserId: string, suggestions: string[]) => {
    const existing = state.challenges.find((row) => row.toUserId === toUserId && !['declined', 'passed', 'matched'].includes(row.status));
    if (existing) return toPublic(existing);
    const row: DemoGlowup = {
      id: `demo-glow-${Date.now()}`,
      fromUserId: 'demo-self',
      toUserId,
      role: 'from',
      otherUserId: toUserId,
      status: 'pending',
      mySuggestions: suggestions,
      theirSuggestions: [],
      fromSuggestions: suggestions,
      toSuggestions: [],
      myVote: null,
      fromVote: null,
      toVote: null,
      verdictReady: false,
      matched: null,
      makeoverGuide: null,
      createdAt: new Date().toISOString(),
    };
    state.challenges.unshift(row);
    demoPassProfile(toUserId);
    emit();
    return toPublic(row);
  },
  respondGlowup: async (id: string, accept: boolean) => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    row.status = accept ? 'accepted' : 'declined';
    emit();
    return toPublic(row);
  },
  simulateOtherAccept: async (id: string) => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    row.status = 'dating';
    row.toSuggestions = ['New hairstyle', 'Trying new social spots'];
    emit();
    return toPublic(row);
  },
  saveGlowupSuggestions: async (id: string, suggestions: string[]) => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    row.fromSuggestions = suggestions;
    if (row.status === 'accepted' || row.status === 'pending') row.status = 'dating';
    emit();
    return toPublic(row);
  },
  buildGlowupGuide: async (id: string, reply?: string) => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    const ideas = [...row.fromSuggestions, ...row.toSuggestions].join(', ') || 'wardrobe refresh';
    row.makeoverGuide = reply || demoCoachReply(`makeover shopping ${ideas}`, false);
    if (row.status === 'accepted' || row.status === 'pending') row.status = 'dating';
    emit();
    return toPublic(row);
  },
  guidePrompt: (id: string) => {
    const row = state.challenges.find((item) => item.id === id);
    const ideas = row ? [...row.fromSuggestions, ...row.toSuggestions].join(', ') : 'wardrobe refresh';
    return `Plan a budget-friendly Shopping and Makeover Date. Suggested changes: ${ideas || 'wardrobe refresh'}.`;
  },
  completeGlowup: async (id: string) => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    row.status = 'verdict';
    emit();
    return toPublic(row);
  },
  voteGlowup: async (id: string, vote: 'match' | 'pass') => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    row.fromVote = vote;
    if (row.fromVote && row.toVote) row.status = row.fromVote === 'match' && row.toVote === 'match' ? 'matched' : 'passed';
    emit();
    return toPublic(row);
  },
  simulateOtherVote: async (id: string, vote: 'match' | 'pass') => {
    const row = state.challenges.find((item) => item.id === id);
    if (!row) throw new Error('Demo challenge not found.');
    row.toVote = vote;
    if (row.fromVote && row.toVote) row.status = row.fromVote === 'match' && row.toVote === 'match' ? 'matched' : 'passed';
    emit();
    return toPublic(row);
  },
  savePlan: async (ideaId: string) => {
    const idea = DEMO_ACTIVITIES.find((row) => row.id === ideaId);
    const plan: DemoPlan = {
      id: `demo-plan-${ideaId}`,
      ideaId,
      title: idea?.title || ideaId,
      category: idea?.category || '',
      budget: idea?.budget || '',
      createdAt: new Date().toISOString(),
    };
    if (!state.plans.some((row) => row.ideaId === ideaId)) state.plans.push(plan);
    emit();
    return plan;
  },
  nearbyNow: () => Boolean(state.nearby?.nearby),
  coachFallback: (message: string) => demoCoachReply(message, Boolean(state.nearby?.nearby)),
};
