import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface VibeUser {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  city?: string;
  country?: string;
  bio?: string;
  interests?: string[];
  isVerified?: boolean;
  relationshipIntentLabel?: string | null;
  voicePrompt?: { url: string; durationSec: number; promptText: string } | null;
  freeTonight?: boolean;
  freeTonightActivity?: string | null;
  greenFlags?: Array<{ friendName: string; note: string }>;
  sharedContext?: string[];
}

export const vibeAPI = {
  status: async () => {
    const response = await axios.get(`${API_BASE}/api/vibe/status`, { headers: headers() });
    return response.data as {
      dealbreakers: string[];
      freeTonight: boolean;
      freeTonightUntil: string | null;
      freeTonightActivity: string | null;
    };
  },
  search: async (q: string, seedUserId?: string) => {
    const response = await axios.get(`${API_BASE}/api/vibe`, {
      headers: headers(),
      params: { q, seedUserId },
    });
    return response.data as { query: string; users: VibeUser[] };
  },
  moreLike: async (userId?: string, tag?: string) => {
    const response = await axios.post(`${API_BASE}/api/vibe/more-like`, { userId, tag }, { headers: headers() });
    return response.data as { query: string; users: VibeUser[] };
  },
  dj: async (pivot?: string) => {
    const response = await axios.post(`${API_BASE}/api/vibe/dj`, { pivot }, { headers: headers() });
    return response.data as { theme: string; title: string; commentary: string; nextPivots: string[]; users: VibeUser[] };
  },
  freeTonight: async (on: boolean, activity?: string) => {
    const response = await axios.post(`${API_BASE}/api/vibe/free-tonight`, { on, activity }, { headers: headers() });
    return response.data as { freeTonight: boolean; freeTonightUntil: string | null; freeTonightActivity: string | null };
  },
  dealbreakers: async (dealbreakers: string[]) => {
    const response = await axios.post(`${API_BASE}/api/vibe/dealbreakers`, { dealbreakers }, { headers: headers() });
    return response.data as { dealbreakers: string[] };
  },
  greenFlagInvite: async () => {
    const response = await axios.post(`${API_BASE}/api/vibe/green-flag-invite`, {}, { headers: headers() });
    return response.data as { token: string; path: string; expiresAt: string };
  },
  checkins: async () => {
    const response = await axios.get(`${API_BASE}/api/vibe/date-checkins`, { headers: headers() });
    return response.data as { checkins: Array<{ id: string; otherUserId: string; acceptedAt: string }> };
  },
  respondCheckin: async (id: string, response: 'yes' | 'no' | 'later') => {
    const res = await axios.post(`${API_BASE}/api/vibe/date-checkins`, { id, response }, { headers: headers() });
    return res.data as { ok: boolean; mutual: boolean };
  },
  publicVouchInfo: async (token: string) => {
    const response = await axios.get(`${API_BASE}/api/vibe/vouch/${token}`);
    return response.data as { firstName: string };
  },
  submitVouch: async (token: string, friendName: string, note: string) => {
    const response = await axios.post(`${API_BASE}/api/vibe/vouch/${token}`, { friendName, note });
    return response.data;
  },
};
