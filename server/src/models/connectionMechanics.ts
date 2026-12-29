import { getUserById, updateUserProfile, type User } from './user.js';
import { getConversation, type Message } from './chat.js';
import { getUserTier, userHasFeature, type PremiumTier } from './premium.js';
import {
  ARCHIVE_AFTER_MS,
  BLIND_REVEAL_MESSAGES,
  DATE_INVITE_MIN_MESSAGES,
  FREE_ACTIVE_CHAT_LIMIT,
  GOLD_ACTIVE_CHAT_LIMIT,
  NUDGE_AFTER_MS,
  PLUS_ACTIVE_CHAT_LIMIT,
  getConversationState,
  hasBackAndForth,
  icebreakerFromState,
  listConversationStatesForUser,
  otherUserId,
  photosRevealed,
  saveConversationState,
  type ArchiveReason,
  type ConversationState,
  type IcebreakerContext,
} from './conversationState.js';
import { boostIsActive } from './referrals.js';

export const RELATIONSHIP_INTENTS = [
  'long_term',
  'long_term_open_short',
  'casual',
  'figuring_out',
] as const;
export type RelationshipIntent = (typeof RELATIONSHIP_INTENTS)[number];

export const RELATIONSHIP_INTENT_LABELS: Record<RelationshipIntent, string> = {
  long_term: 'Long-term partner',
  long_term_open_short: 'Long-term, open to short',
  casual: 'Casual dating',
  figuring_out: 'Still figuring it out',
};

export const DATE_PRESETS = ['Coffee', 'Walk', 'Drinks', 'Museum'] as const;

export class ChatLimitError extends Error {
  code = 'CHAT_LIMIT';
  status = 403;
  capacity: ChatCapacity;
  constructor(capacity: ChatCapacity) {
    super('Focus on your 5 current connections! Archive a chat, unmatch, or mark one as moved off-app to open a new match.');
    this.capacity = capacity;
  }
}

export interface ChatCapacity {
  activeCount: number;
  limit: number;
  paused: boolean;
  plus: boolean;
  tier: PremiumTier;
  banner: string | null;
}

type DiscoveryUser = Pick<
  User,
  | 'id'
  | 'profilePicture'
  | 'bio'
  | 'relationshipIntent'
  | 'dateLookingFor'
  | 'photoVerifiedAt'
  | 'isVerified'
  | 'voicePrompt'
  | 'age'
  | 'gender'
  | 'city'
  | 'visibilityBoostUntil'
  | 'location'
  | 'profileClickCount'
  | 'profileImpressionCount'
  | 'discoverVerifiedOnly'
  | 'discoverRelationshipIntent'
  | 'dealbreakers'
  | 'smoking'
  | 'drinking'
  | 'hasKids'
>;

export function isVerifiedUser(user: Pick<User, 'photoVerifiedAt'> & { isVerified?: boolean }): boolean {
  return Boolean(user.isVerified || user.photoVerifiedAt);
}

export function normalizeRelationshipIntent(value: unknown): RelationshipIntent | null {
  if (typeof value !== 'string') return null;
  return (RELATIONSHIP_INTENTS as readonly string[]).includes(value) ? (value as RelationshipIntent) : null;
}

export function isSystemOpener(content: string): boolean {
  const text = (content || '').trim();
  return (
    text.startsWith("You're matched") ||
    text.includes('Reply within 24 hours') ||
    text.includes('pitched and you said yes')
  );
}

export function isHumanMessage(msg: Message): boolean {
  if (msg.kind && msg.kind !== 'text' && msg.kind !== 'icebreaker') return true;
  return !isSystemOpener(msg.content);
}

const CRYPTO_RE =
  /\b(bitcoin|btc\b|ethereum|eth\b|usdt|usdc|crypto(currency)?|binance|coinbase|wallet\s+address|seed\s+phrase|nft\b|forex|wire\s+me|western\s+union|gift\s+card)\b/i;
const LINK_RE = /\b((https?:\/\/|www\.)[^\s]+|[a-z0-9-]+\.(com|net|org|io|xyz|app|me|info|co)(\/[^\s]*)?)/i;
const OFFAPP_RE = /\b(telegram|whats?app|signal|wickr|onlyfans|cash\s*app|venmo|paypal\.me)\b/i;

export function checkScamSpam(content: string): { blocked: boolean; reason?: string } {
  if (!content || typeof content !== 'string') return { blocked: false };
  if (content.startsWith('data:') || content.startsWith('HOOKUPGIF:')) return { blocked: false };
  if (CRYPTO_RE.test(content) || OFFAPP_RE.test(content)) {
    return {
      blocked: true,
      reason: 'This message looks like a scam or off-app payment request, so it was blocked.',
    };
  }
  if (LINK_RE.test(content)) {
    return {
      blocked: true,
      reason: 'External links are blocked in chat to keep conversations safe.',
    };
  }
  return { blocked: false };
}

export async function chatLimitForUser(userId: string): Promise<number> {
  const tier = await getUserTier(userId);
  const user = await getUserById(userId);
  const extra =
    user?.extraChatSlotUntil && new Date(user.extraChatSlotUntil).getTime() > Date.now() ? 1 : 0;
  if (tier === 'platinum') return 99;
  if (tier === 'gold') return GOLD_ACTIVE_CHAT_LIMIT + extra;
  if (tier === 'plus' || (await userHasFeature(userId, 'extra_chat_slots'))) return PLUS_ACTIVE_CHAT_LIMIT + extra;
  return FREE_ACTIVE_CHAT_LIMIT + extra;
}

export async function countActiveChats(userId: string): Promise<number> {
  const user = await getUserById(userId);
  const unmatched = new Set(user?.unmatchedUsers || []);
  const blocked = new Set(user?.blockedUsers || []);
  const states = await listConversationStatesForUser(userId);
  const { getUserConversations } = await import('./chat.js');
  const convos = await getUserConversations(userId);
  const ids = new Set<string>();
  for (const c of convos) {
    if (unmatched.has(c.userId) || blocked.has(c.userId)) continue;
    ids.add(c.userId);
  }
  for (const s of states) {
    const other = otherUserId(s, userId);
    if (unmatched.has(other) || blocked.has(other)) continue;
    if (s.messageCount > 0 || s.lastMessageAt) ids.add(other);
  }
  let active = 0;
  for (const other of ids) {
    const state = states.find((s) => otherUserId(s, userId) === other) || (await getConversationState(userId, other));
    if (state.archivedAt) continue;
    active += 1;
  }
  return active;
}

export async function getChatCapacity(userId: string): Promise<ChatCapacity> {
  const [activeCount, limit, tier] = await Promise.all([
    countActiveChats(userId),
    chatLimitForUser(userId),
    getUserTier(userId),
  ]);
  const paused = activeCount >= limit;
  return {
    activeCount,
    limit,
    paused,
    plus: tier !== 'free',
    tier,
    banner: paused
      ? `Focus on your ${Math.min(limit, FREE_ACTIVE_CHAT_LIMIT) === 5 && limit === 5 ? '5' : limit} current connections! Archive a chat, unmatch, or mark one as moved off-app to open a new match.`
      : null,
  };
}

export async function conversationExists(userId: string, otherUserId: string): Promise<boolean> {
  const messages = await getConversation(userId, otherUserId);
  return messages.length > 0;
}

export async function assertCanOpenNewChat(userId: string, otherId: string): Promise<void> {
  if (await conversationExists(userId, otherId)) return;
  const capacity = await getChatCapacity(userId);
  if (capacity.paused) throw new ChatLimitError(capacity);
}

export async function assertBothCanMatch(userA: string, userB: string): Promise<void> {
  await assertCanOpenNewChat(userA, userB);
  await assertCanOpenNewChat(userB, userA);
}

export async function ensureConversationState(
  userId1: string,
  userId2: string,
  opts?: { blindMode?: boolean }
): Promise<ConversationState> {
  const state = await getConversationState(userId1, userId2);
  if (opts?.blindMode && !state.blindMode && !state.lastMessageAt) {
    state.blindMode = true;
  }
  if (!state.lastMessageAt) {
    return saveConversationState(state);
  }
  return state;
}

export async function recordMessageOnState(
  fromUserId: string,
  toUserId: string,
  message: Message,
  icebreaker?: IcebreakerContext | null
): Promise<ConversationState> {
  const state = await getConversationState(fromUserId, toUserId);
  const now = new Date(message.createdAt).toISOString();
  state.lastMessageAt = now;
  state.messageCount += 1;
  state.archivedAt = null;
  state.archiveReason = null;
  state.nudge48hSentAt = null;
  if (isHumanMessage(message)) {
    state.lastHumanMessageAt = now;
    if (fromUserId === state.userA) state.humanFromA = true;
    else state.humanFromB = true;
  }
  if (icebreaker && !state.icebreakerKind) {
    state.icebreakerKind = icebreaker.kind;
    state.icebreakerRef = icebreaker.ref;
    state.icebreakerLabel = icebreaker.label;
    state.icebreakerMediaUrl = icebreaker.mediaUrl || null;
  }
  return saveConversationState(state);
}

export async function applySilenceRules(userId: string, otherId: string): Promise<{
  state: ConversationState;
  nudge: boolean;
  archived: boolean;
}> {
  const state = await getConversationState(userId, otherId);
  if (state.archivedAt || !hasBackAndForth(state) || !state.lastHumanMessageAt) {
    return { state, nudge: false, archived: false };
  }
  const silentMs = Date.now() - new Date(state.lastHumanMessageAt).getTime();
  if (silentMs >= ARCHIVE_AFTER_MS) {
    state.archivedAt = new Date().toISOString();
    state.archiveReason = 'silence_72h';
    const saved = await saveConversationState(state);
    return { state: saved, nudge: false, archived: true };
  }
  if (silentMs >= NUDGE_AFTER_MS) {
    if (!state.nudge48hSentAt) {
      state.nudge48hSentAt = new Date().toISOString();
      await saveConversationState(state);
    }
    return { state, nudge: true, archived: false };
  }
  return { state, nudge: false, archived: false };
}

export async function archiveConversation(
  userId: string,
  otherId: string,
  reason: ArchiveReason
): Promise<ConversationState> {
  const state = await getConversationState(userId, otherId);
  state.archivedAt = new Date().toISOString();
  state.archiveReason = reason;
  state.reviveRequestedBy = null;
  state.reviveAccepted = false;
  return saveConversationState(state);
}

export async function requestRevive(userId: string, otherId: string): Promise<ConversationState> {
  const state = await getConversationState(userId, otherId);
  if (!state.archivedAt) throw new Error('This chat is not archived.');
  const unlimited = await userHasFeature(userId, 'unlimited_revives');
  if (state.reviveUsed && !unlimited) {
    const user = await getUserById(userId);
    const tokens = user?.reviveTokens || 0;
    if (tokens > 0) {
      await updateUserProfile(userId, { reviveTokens: tokens - 1 });
    } else {
      throw new Error('Free accounts get one revive per chat. Plus unlocks unlimited revives.');
    }
  }
  if (state.reviveRequestedBy && state.reviveRequestedBy !== userId) {
    state.reviveAccepted = true;
    state.archivedAt = null;
    state.archiveReason = null;
    state.reviveUsed = true;
    state.reviveRequestedBy = null;
    state.lastHumanMessageAt = new Date().toISOString();
    state.nudge48hSentAt = null;
    return saveConversationState(state);
  }
  state.reviveRequestedBy = userId;
  return saveConversationState(state);
}

export async function conversationNeedsIcebreaker(userId: string, otherId: string): Promise<boolean> {
  const messages = await getConversation(userId, otherId);
  const human = messages.filter(isHumanMessage);
  if (human.length > 0) return false;
  const state = await getConversationState(userId, otherId);
  return !state.icebreakerKind;
}

export function parseIcebreaker(raw: unknown): IcebreakerContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const kind = obj.kind === 'photo' || obj.kind === 'prompt' ? obj.kind : null;
  const label = typeof obj.label === 'string' ? obj.label.trim() : '';
  const ref = typeof obj.ref === 'string' ? obj.ref.trim() : '';
  if (!kind || !label) return null;
  return {
    kind,
    ref: ref || label,
    label: label.slice(0, 180),
    mediaUrl: typeof obj.mediaUrl === 'string' ? obj.mediaUrl : null,
  };
}

export async function humanMessageCount(userId: string, otherId: string): Promise<number> {
  const messages = await getConversation(userId, otherId);
  return messages.filter(isHumanMessage).length;
}

export function profileCompleteness(user: DiscoveryUser): number {
  let score = 0;
  if (user.profilePicture) score += 20;
  if (user.bio && user.bio.trim().length >= 20) score += 15;
  if (user.relationshipIntent || (user.dateLookingFor && user.dateLookingFor.length)) score += 15;
  if (isVerifiedUser(user)) score += 20;
  if (user.voicePrompt?.url) score += 15;
  if (user.age && user.gender && user.city) score += 15;
  return score;
}

export async function responseRateForUser(userId: string): Promise<number> {
  const states = await listConversationStatesForUser(userId);
  if (states.length === 0) return 0.55;
  let replied = 0;
  let threads = 0;
  for (const s of states) {
    const theyStarted = s.userA === userId ? s.humanFromB : s.humanFromA;
    const iReplied = s.userA === userId ? s.humanFromA : s.humanFromB;
    if (!theyStarted && !iReplied) continue;
    threads += 1;
    if (iReplied) replied += 1;
  }
  if (threads === 0) return 0.55;
  return replied / threads;
}

export async function discoveryScore(user: DiscoveryUser): Promise<number> {
  const completeness = profileCompleteness(user);
  const response = await responseRateForUser(user.id);
  const verified = isVerifiedUser(user) ? 12 : 0;
  const boost = boostIsActive(user.visibilityBoostUntil) ? 18 : 0;
  const activeRecently =
    user.location?.updatedAt && Date.now() - new Date(user.location.updatedAt as string).getTime() < 48 * 60 * 60 * 1000
      ? 10
      : 0;
  const popularity = Math.min(8, Math.round(((user.profileClickCount ?? 0) / Math.max(user.profileImpressionCount ?? 1, 1)) * 10));
  return completeness + response * 30 + verified + boost + activeRecently + popularity;
}

export function matchesDiscoveryFilters(
  viewer: DiscoveryUser,
  candidate: DiscoveryUser,
  filters: { verifiedOnly?: boolean; relationshipIntent?: string | null }
): boolean {
  if (filters.verifiedOnly && !isVerifiedUser(candidate)) return false;
  const intent = normalizeRelationshipIntent(filters.relationshipIntent);
  if (intent && normalizeRelationshipIntent(candidate.relationshipIntent) !== intent) return false;
  if (viewer.discoverVerifiedOnly && !isVerifiedUser(candidate)) return false;
  const savedIntent = normalizeRelationshipIntent(viewer.discoverRelationshipIntent);
  if (savedIntent && normalizeRelationshipIntent(candidate.relationshipIntent) !== savedIntent) return false;
  const bars = Array.isArray((viewer as { dealbreakers?: string[] }).dealbreakers)
    ? ((viewer as { dealbreakers?: string[] }).dealbreakers as string[])
    : [];
  if (bars.includes('verified') && !isVerifiedUser(candidate)) return false;
  if (bars.includes('intent')) {
    const mine = normalizeRelationshipIntent(viewer.relationshipIntent);
    const theirs = normalizeRelationshipIntent(candidate.relationshipIntent);
    if (mine && theirs && mine !== theirs) return false;
  }
  if (bars.includes('smoking') && (candidate as { smoking?: string | null }).smoking === 'yes') return false;
  if (bars.includes('drinking') && (candidate as { drinking?: string | null }).drinking === 'yes') return false;
  if (bars.includes('kids') && (candidate as { hasKids?: string | null }).hasKids === 'yes') return false;
  const theirBars = Array.isArray((candidate as { dealbreakers?: string[] }).dealbreakers)
    ? ((candidate as { dealbreakers?: string[] }).dealbreakers as string[])
    : [];
  if (theirBars.includes('verified') && !isVerifiedUser(viewer)) return false;
  if (theirBars.includes('intent')) {
    const mine = normalizeRelationshipIntent(viewer.relationshipIntent);
    const theirs = normalizeRelationshipIntent(candidate.relationshipIntent);
    if (mine && theirs && mine !== theirs) return false;
  }
  if (theirBars.includes('smoking') && (viewer as { smoking?: string | null }).smoking === 'yes') return false;
  if (theirBars.includes('drinking') && (viewer as { drinking?: string | null }).drinking === 'yes') return false;
  if (theirBars.includes('kids') && (viewer as { hasKids?: string | null }).hasKids === 'yes') return false;
  return true;
}

export async function decorateDiscoveryUser<T extends { id: string }>(
  viewerId: string,
  base: T,
  candidate: DiscoveryUser
): Promise<T & {
  isVerified: boolean;
  relationshipIntent: RelationshipIntent | null;
  relationshipIntentLabel: string | null;
  voicePrompt: User['voicePrompt'];
  visibilityBoost: boolean;
}> {
  const intent = normalizeRelationshipIntent(candidate.relationshipIntent);
  return {
    ...base,
    isVerified: isVerifiedUser(candidate),
    relationshipIntent: intent,
    relationshipIntentLabel: intent ? RELATIONSHIP_INTENT_LABELS[intent] : null,
    voicePrompt: candidate.voicePrompt ?? null,
    visibilityBoost: boostIsActive(candidate.visibilityBoostUntil),
  };
}

export async function publicConversationMeta(userId: string, otherId: string) {
  const silence = await applySilenceRules(userId, otherId);
  const state = silence.state;
  const count = await humanMessageCount(userId, otherId);
  const myReveal = state.userA === userId ? state.blindRevealA : state.blindRevealB;
  const theirReveal = state.userA === userId ? state.blindRevealB : state.blindRevealA;
  return {
    archived: Boolean(state.archivedAt),
    archiveReason: state.archiveReason,
    lastMessageAt: state.lastMessageAt,
    lastHumanMessageAt: state.lastHumanMessageAt,
    nudge: silence.nudge,
    nudgeText: silence.nudge ? 'Keep the spark alive!' : null,
    reviveRequestedBy: state.reviveRequestedBy,
    reviveUsed: state.reviveUsed,
    icebreaker: icebreakerFromState(state),
    needsIcebreaker: await conversationNeedsIcebreaker(userId, otherId),
    humanMessageCount: count,
    canSuggestDate: count >= DATE_INVITE_MIN_MESSAGES,
    blind: {
      active: state.blindMode && !photosRevealed(state),
      photosRevealed: photosRevealed(state),
      messageCount: state.messageCount,
      revealAfter: BLIND_REVEAL_MESSAGES,
      myReveal,
      theirReveal,
      canReveal: state.blindMode && state.messageCount >= BLIND_REVEAL_MESSAGES,
    },
  };
}

export async function setBlindReveal(userId: string, otherId: string): Promise<ConversationState> {
  const state = await getConversationState(userId, otherId);
  if (!state.blindMode) throw new Error('This chat is not in Blind Vibe Check.');
  if (state.messageCount < BLIND_REVEAL_MESSAGES) {
    throw new Error(`Photos stay blurred until you have exchanged ${BLIND_REVEAL_MESSAGES} messages.`);
  }
  if (state.userA === userId) state.blindRevealA = true;
  else state.blindRevealB = true;
  return saveConversationState(state);
}

export async function maybeStartBlindMode(userA: string, userB: string): Promise<void> {
  const [a, b] = await Promise.all([getUserById(userA), getUserById(userB)]);
  if (a?.blindVibeEnabled && b?.blindVibeEnabled) {
    await ensureConversationState(userA, userB, { blindMode: true });
  } else {
    await ensureConversationState(userA, userB);
  }
}

export async function fairnessBoostForWalk(user: DiscoveryUser): Promise<number> {
  const score = await discoveryScore(user);
  return Math.round(score / 8);
}

export { DATE_INVITE_MIN_MESSAGES, BLIND_REVEAL_MESSAGES };
