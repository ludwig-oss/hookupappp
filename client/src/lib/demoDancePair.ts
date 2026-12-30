import { DEMO_PROFILES } from '../features/social-suite/demoCatalog';
import type { DanceCandidate, DanceMove, DancePairView, DanceState } from '../api/dancePair';

const KEY = 'demoDancePair';
const LOCK_KEY = 'demoDanceLock';
const TALK_MS = 45_000;
const FOLLOWUP_MS = 10 * 60 * 60 * 1000;

function babySteps(move: DanceMove): string[] {
  if (move.steps?.length) return move.steps;
  return [
    'Stand still. Put your feet a little apart, like two train tracks.',
    'Bend your knees a tiny bit. Soft knees, not a big squat.',
    'Listen for the beat. Nod your head: one, two, three, four.',
    `Now try ${move.name}, very slowly: ${move.cue}`,
    'Do that same small move four times. Slow is perfect.',
    'Stop, smile, and ask: want to try this with me?',
  ];
}

const GENRE_DEMO: Record<string, string> = {
  afrobeats: 'demo-maya',
  hiphop: 'demo-maya',
  rnb: 'demo-maya',
  latin: 'demo-sofia',
  pop: 'demo-sofia',
  kpop: 'demo-sofia',
  house: 'demo-jonas',
  rock: 'demo-jonas',
  disco: 'demo-amir',
  dancehall: 'demo-amir',
  amapiano: 'demo-amir',
  country: 'demo-amir',
};

interface DemoLock {
  misses: number;
  lockedUntil: string | null;
}

function readPair(): DancePairView | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DancePairView) : null;
  } catch {
    return null;
  }
}

function writePair(pair: DancePairView | null) {
  if (!pair) sessionStorage.removeItem(KEY);
  else sessionStorage.setItem(KEY, JSON.stringify(pair));
}

function readLock(): DemoLock {
  try {
    const raw = sessionStorage.getItem(LOCK_KEY);
    return raw ? (JSON.parse(raw) as DemoLock) : { misses: 0, lockedUntil: null };
  } catch {
    return { misses: 0, lockedUntil: null };
  }
}

function writeLock(lock: DemoLock) {
  sessionStorage.setItem(LOCK_KEY, JSON.stringify(lock));
}

function lockMessage(lock: DemoLock): string | null {
  if (!lock.lockedUntil || new Date(lock.lockedUntil).getTime() <= Date.now()) return null;
  return 'You skipped the follow-up three times. Dance pairing is locked for a week. You need to try and give the person you chose a chance.';
}

export function demoDanceCandidate(music: string): DanceCandidate {
  const id = GENRE_DEMO[music] || 'demo-maya';
  const profile = DEMO_PROFILES.find((item) => item.id === id) || DEMO_PROFILES[0];
  const potential = profile.id === 'demo-sofia';
  return {
    id: profile.id,
    name: profile.name,
    username: profile.id.replace(/^demo-/, ''),
    profilePicture: null,
    reason: potential ? 'potential' : 'nearby-type',
    reasonLabel: potential ? 'Someone with potential nearby' : 'Nearby and close to your type',
    distanceLabel: 'Nearby · demo',
  };
}

function tick(pair: DancePairView): DancePairView {
  const next = { ...pair, messages: [...pair.messages] };
  if (next.stage === 'talk' && next.talkEndsAt && new Date(next.talkEndsAt).getTime() <= Date.now()) {
    next.stage = 'breather';
    next.followupAt = new Date(Date.now() + FOLLOWUP_MS).toISOString();
    next.messages.push({
      fromUserId: 'system',
      text: 'Time is up. You will reply later to see if you are a match. Take a breather.',
      at: new Date().toISOString(),
    });
  }
  if (next.stage === 'breather' && next.followupAt && new Date(next.followupAt).getTime() <= Date.now()) {
    next.stage = 'followup';
  }
  next.talkMsLeft = next.talkEndsAt ? Math.max(0, new Date(next.talkEndsAt).getTime() - Date.now()) : 0;
  next.wingman = next.stage === 'talk' && next.talkMsLeft > TALK_MS - 15_000;
  return next;
}

export function demoDanceState(base: DanceState, music?: string): DanceState {
  const lock = readLock();
  if (lock.lockedUntil && new Date(lock.lockedUntil).getTime() <= Date.now()) {
    writeLock({ misses: 0, lockedUntil: null });
  }
  const freshLock = readLock();
  const pair = readPair();
  if (pair && (pair.stage === 'done' || pair.stage === 'declined')) writePair(null);
  const live = readPair();
  const ticked = live ? tick(live) : null;
  if (ticked) writePair(ticked);
  const genre = music || ticked?.music || 'pop';
  return {
    ...base,
    lock: { ...freshLock, message: lockMessage(freshLock) },
    pair: ticked,
    candidate: ticked ? null : demoDanceCandidate(genre),
    moves: (base.allMoves || base.moves || []).filter((move) => !genre || move.genres.includes(genre as DanceMove['genres'][number])),
  };
}

export function startDemoDance(base: DanceState, music: string): DanceState {
  const lock = readLock();
  if (lockMessage(lock)) return demoDanceState(base, music);
  const candidate = demoDanceCandidate(music);
  const pair: DancePairView = {
    id: `demo-dance-${Date.now()}`,
    music,
    reason: candidate.reason,
    stage: 'agree',
    prompt: 'What song always gets you moving, even on a tired night?',
    messages: [],
    talkEndsAt: null,
    talkMsLeft: 0,
    wingman: false,
    followupAt: null,
    partner: {
      id: candidate.id,
      name: candidate.name,
      username: candidate.username,
      profilePicture: null,
    },
    myAgree: null,
    theirAgree: null,
    myStyle: null,
    theirStyle: null,
    myMoveId: null,
    theirMoveId: null,
    myFollowup: null,
    theirFollowup: null,
  };
  writePair(pair);
  return demoDanceState(base, music);
}

export function updateDemoDance(base: DanceState, patch: (pair: DancePairView) => DancePairView): DanceState {
  const current = readPair();
  if (!current) return demoDanceState(base);
  writePair(tick(patch({ ...current, messages: [...current.messages] })));
  return demoDanceState(base, current.music);
}

export function demoAgree(base: DanceState, yes: boolean): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.myAgree = yes;
    pair.theirAgree = yes;
    pair.stage = yes ? 'style' : 'declined';
    if (yes) {
      pair.messages.push({
        fromUserId: pair.partner.id,
        text: `${pair.partner.name} wants to dance with you too. Session only.`,
        at: new Date().toISOString(),
      });
    }
    return pair;
  });
}

export function demoStyle(base: DanceState, style: 'challenge' | 'together'): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.myStyle = style;
    pair.theirStyle = style;
    pair.stage = 'moves';
    return pair;
  });
}

export function demoMove(base: DanceState, move: DanceMove, theirMove: DanceMove): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.myMoveId = move.id;
    pair.theirMoveId = theirMove.id;
    pair.stage = 'dance_chat';
    pair.messages.push({
      fromUserId: 'system',
      text: `Baby steps for ${move.name}: ${babySteps(move).join(' ')} Then ${theirMove.name}: ${babySteps(theirMove).join(' ')}`,
      at: new Date().toISOString(),
    });
    return pair;
  });
}

export function demoMessage(base: DanceState, text: string): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.messages.push({ fromUserId: 'me', text, at: new Date().toISOString() });
    pair.messages.push({
      fromUserId: pair.partner.id,
      text: pair.stage === 'talk' ? 'I hear you. Keep going — this is a demo chat.' : 'Nice move. Want to try that one together?',
      at: new Date().toISOString(),
    });
    return pair;
  });
}

export function demoSmoke(base: DanceState): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.stage = 'smoke';
    return pair;
  });
}

export function demoTalk(base: DanceState): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.stage = 'talk';
    pair.talkEndsAt = new Date(Date.now() + TALK_MS).toISOString();
    pair.talkMsLeft = TALK_MS;
    pair.wingman = true;
    pair.messages.push({
      fromUserId: 'system',
      text: `You are in the chat. Here is what to talk about: ${pair.prompt}`,
      at: new Date().toISOString(),
    });
    return pair;
  });
}

export function demoPrompt(base: DanceState): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.prompt = 'If this dance turned into a walk after, where would you go?';
    pair.messages.push({
      fromUserId: 'system',
      text: `Next thing to talk about: ${pair.prompt}`,
      at: new Date().toISOString(),
    });
    return pair;
  });
}

export function demoEject(base: DanceState): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.stage = 'breather';
    pair.followupAt = new Date(Date.now() + FOLLOWUP_MS).toISOString();
    pair.messages.push({
      fromUserId: 'system',
      text: 'The round ended. You will reply later to see if you are a match. Take a breather.',
      at: new Date().toISOString(),
    });
    return pair;
  });
}

export function demoFollowup(base: DanceState, continueTalking: boolean): DanceState {
  if (continueTalking) writeLock({ misses: 0, lockedUntil: null });
  const next = updateDemoDance(base, (pair) => {
    pair.myFollowup = continueTalking;
    pair.theirFollowup = continueTalking;
    pair.stage = 'done';
    return pair;
  });
  writePair(null);
  return { ...next, pair: next.pair ? { ...next.pair, stage: 'done', myFollowup: continueTalking } : null };
}

export function demoMiss(base: DanceState): DanceState {
  const lock = readLock();
  const misses = lock.misses + 1;
  writeLock({
    misses,
    lockedUntil: misses >= 3 ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null,
  });
  writePair(null);
  return demoDanceState(base);
}

export function demoNextDay(base: DanceState): DanceState {
  return updateDemoDance(base, (pair) => {
    pair.stage = 'followup';
    pair.followupAt = new Date().toISOString();
    return pair;
  });
}

export function clearDemoDance() {
  writePair(null);
}
