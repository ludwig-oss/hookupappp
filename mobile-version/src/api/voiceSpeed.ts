import axios from 'axios';
import { API_BASE } from './config';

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
    const res = await axios.get(`${BASE}/radio`);
    return res.data as VoiceRadioState;
  },
  start: async (targetUserId?: string) => {
    const res = await axios.post(`${BASE}/start`, { targetUserId });
    return res.data as VoiceRadioState;
  },
  clip: async (sessionId: string, clip: string) => {
    const res = await axios.post(`${BASE}/${sessionId}/clip`, { clip });
    return res.data as VoiceRadioState;
  },
  decide: async (sessionId: string, like: boolean) => {
    const res = await axios.post(`${BASE}/${sessionId}/decide`, { like });
    return res.data as VoiceRadioState;
  },
  skip: async (sessionId?: string) => {
    const res = await axios.post(`${BASE}/skip`, { sessionId });
    return res.data as VoiceRadioState;
  },
  reveal: async (sessionId: string) => {
    const res = await axios.post(`${BASE}/${sessionId}/reveal`, {});
    return res.data as VoiceRadioState;
  },
  emojiChallenges: async () => {
    const res = await axios.get(`${BASE}/emoji-challenges`);
    return res.data as { challenges: EmojiChallengeCard[] };
  },
};
