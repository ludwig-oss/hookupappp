import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

const API_URL = `${API_BASE}/api/mechanics`;

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export type RelationshipIntent = 'long_term' | 'long_term_open_short' | 'casual' | 'figuring_out';

export const RELATIONSHIP_INTENT_OPTIONS: { id: RelationshipIntent; label: string }[] = [
  { id: 'long_term', label: 'Long-term partner' },
  { id: 'long_term_open_short', label: 'Long-term, open to short' },
  { id: 'casual', label: 'Casual dating' },
  { id: 'figuring_out', label: 'Still figuring it out' },
];

export interface ChatCapacity {
  activeCount: number;
  limit: number;
  paused: boolean;
  plus: boolean;
  tier: string;
  banner: string | null;
}

export interface IcebreakerOption {
  kind: 'photo' | 'prompt';
  ref: string;
  label: string;
  mediaUrl?: string | null;
}

export interface ConversationMechanics {
  archived: boolean;
  archiveReason: string | null;
  lastMessageAt: string | null;
  lastHumanMessageAt: string | null;
  nudge: boolean;
  nudgeText: string | null;
  reviveRequestedBy: string | null;
  reviveUsed: boolean;
  icebreaker: IcebreakerOption | null;
  needsIcebreaker: boolean;
  humanMessageCount: number;
  canSuggestDate: boolean;
  blind: {
    active: boolean;
    photosRevealed: boolean;
    messageCount: number;
    revealAfter: number;
    myReveal: boolean;
    theirReveal: boolean;
    canReveal: boolean;
  };
}

export const mechanicsAPI = {
  status: async () => {
    const response = await axios.get(`${API_URL}/status`, { headers: headers() });
    return response.data as {
      capacity: ChatCapacity;
      isVerified: boolean;
      relationshipIntent: RelationshipIntent | null;
      intents: { id: RelationshipIntent; label: string }[];
      voicePrompt: { url: string; durationSec: number; promptText: string } | null;
      blindVibeEnabled: boolean;
      discoverVerifiedOnly: boolean;
      discoverRelationshipIntent: string | null;
      visibilityBoostUntil: string | null;
    };
  },
  capacity: async () => {
    const response = await axios.get(`${API_URL}/capacity`, { headers: headers() });
    return response.data as ChatCapacity;
  },
  referral: async () => {
    const response = await axios.get(`${API_URL}/referral`, { headers: headers() });
    return response.data as { code: string; boostUntil: string | null; referredBy: string | null };
  },
  redeem: async (code: string) => {
    const response = await axios.post(`${API_URL}/referral/redeem`, { code }, { headers: headers() });
    return response.data;
  },
  saveSettings: async (updates: Record<string, unknown>) => {
    const response = await axios.post(`${API_URL}/settings`, updates, { headers: headers() });
    return response.data;
  },
  verifyPose: async (pose: string, media: string) => {
    const response = await axios.post(`${API_URL}/verify-pose`, { pose, media }, { headers: headers() });
    return response.data;
  },
  archive: async (otherUserId: string, reason: 'user_archive' | 'off_app' = 'user_archive') => {
    const response = await axios.post(`${API_URL}/archive`, { otherUserId, reason }, { headers: headers() });
    return response.data;
  },
  revive: async (otherUserId: string) => {
    const response = await axios.post(`${API_URL}/revive`, { otherUserId }, { headers: headers() });
    return response.data as { revived: boolean; waitingForOther: boolean };
  },
  blindReveal: async (otherUserId: string) => {
    const response = await axios.post(`${API_URL}/blind-reveal`, { otherUserId }, { headers: headers() });
    return response.data as ConversationMechanics;
  },
  dateInvite: async (toUserId: string, activity: string, windowLabel: string) => {
    const response = await axios.post(`${API_URL}/date-invite`, { toUserId, activity, windowLabel }, { headers: headers() });
    return response.data;
  },
  respondDateInvite: async (otherUserId: string, messageId: string, action: 'accept' | 'suggest_another', windowLabel?: string) => {
    const response = await axios.post(
      `${API_URL}/date-invite/respond`,
      { otherUserId, messageId, action, windowLabel },
      { headers: headers() }
    );
    return response.data;
  },
  icebreakerOptions: async (otherUserId: string) => {
    const response = await axios.get(`${API_URL}/icebreaker/${otherUserId}`, { headers: headers() });
    return response.data as { photos: IcebreakerOption[]; prompts: IcebreakerOption[]; needsIcebreaker: boolean };
  },
  conversation: async (otherUserId: string) => {
    const response = await axios.get(`${API_URL}/conversation/${otherUserId}`, { headers: headers() });
    return response.data as ConversationMechanics;
  },
};
