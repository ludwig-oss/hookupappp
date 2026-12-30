import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const BASE = `${API_BASE}/api/voice-speed`;

export type RadioLabel = 'new' | 'trending' | 'niche';

export interface VoiceRadioCard {
  userId: string;
  displayName: string;
  label: RadioLabel;
  labelText: string;
  score: number;
  shared: string[];
  city: string | null;
  hasVoicePrompt: boolean;
}

export interface VoiceSpeedSessionPublic {
  id: string;
  status: 'live' | 'deciding' | 'matched' | 'ended';
  label: RadioLabel;
  labelText: string;
  startedAt: string;
  endsAt: string;
  msRemaining: number;
  myClip: string | null;
  theirClip: string | null;
  myLike: boolean | null;
  theirLike: boolean | null;
  revealed: boolean;
  theirVoiceUrl: string | null;
  partner: { id: string; name: string; profilePicture: string | null } | null;
}

export interface VoiceRadioState {
  queue: VoiceRadioCard[];
  session: VoiceSpeedSessionPublic | null;
  historyCount: number;
}

export interface EmojiChallengeCard {
  active: boolean;
  remaining: number;
  endsAt: string | null;
  reason: 'new_match' | 'periodic' | null;
  banner: string | null;
  otherUserId: string;
  name: string;
  profilePicture: string | null;
}

export const voiceSpeedAPI = {
  radio: async () => {
    const res = await axios.get(`${BASE}/radio`, { headers: headers() });
    return res.data as VoiceRadioState;
  },
  start: async (targetUserId?: string) => {
    const res = await axios.post(`${BASE}/start`, { targetUserId }, { headers: headers() });
    return res.data as VoiceRadioState;
  },
  clip: async (sessionId: string, clip: string) => {
    const res = await axios.post(`${BASE}/${sessionId}/clip`, { clip }, { headers: headers() });
    return res.data as VoiceRadioState;
  },
  decide: async (sessionId: string, like: boolean) => {
    const res = await axios.post(`${BASE}/${sessionId}/decide`, { like }, { headers: headers() });
    return res.data as VoiceRadioState;
  },
  skip: async (sessionId?: string) => {
    const res = await axios.post(`${BASE}/skip`, { sessionId }, { headers: headers() });
    return res.data as VoiceRadioState;
  },
  reveal: async (sessionId: string) => {
    const res = await axios.post(`${BASE}/${sessionId}/reveal`, {}, { headers: headers() });
    return res.data as VoiceRadioState;
  },
  emojiChallenges: async () => {
    const res = await axios.get(`${BASE}/emoji-challenges`, { headers: headers() });
    return res.data as { challenges: EmojiChallengeCard[] };
  },
};
