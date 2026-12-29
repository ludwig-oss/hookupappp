import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const BASE = `${API_BASE}/api/circle`;

export type ConnectionMode = 'dating' | 'growth' | 'both';

export interface CircleStatus {
  nearbyHintsEnabled: boolean;
  hideFromMyCircle: boolean;
  connectionMode: ConnectionMode;
  growthGoals: string[];
  growthCanHelp: string[];
  growthNeedsHelp: string[];
  lifeChapters: string[];
  lifeChapterLabels: Record<string, string>;
  comfortViewEnabled: boolean;
  comfortViewSuggested: boolean;
  innerCircle: Array<{ id: string; name: string; username: string }>;
  icebreakers: Array<{ id: string; label: string; text: string }>;
}

export interface NearbyHint {
  hintId: string;
  matchPercent: number;
  sharedInterest: string | null;
  message: string;
}

export interface GrowthAlly {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  city: string | null;
  growthGoals: string[];
  growthCanHelp: string[];
  growthNeedsHelp: string[];
  helpBanner: string | null;
}

export const circleHubAPI = {
  status: async () => (await axios.get(`${BASE}/status`, { headers: headers() })).data as CircleStatus,
  savePrefs: async (patch: Partial<CircleStatus>) =>
    (await axios.patch(`${BASE}/prefs`, patch, { headers: headers() })).data as CircleStatus,
  syncContacts: async (phones: string[]) =>
    (await axios.post(`${BASE}/contacts`, { phones }, { headers: headers() })).data as { stored: number },
  syncHashes: async (hashes: string[]) =>
    (await axios.post(`${BASE}/contacts`, { hashes }, { headers: headers() })).data as { stored: number },
  addInnerCircle: async (username: string) =>
    (await axios.post(`${BASE}/inner-circle`, { username }, { headers: headers() })).data,
  removeInnerCircle: async (friendUserId: string) => {
    await axios.delete(`${BASE}/inner-circle/${friendUserId}`, { headers: headers() });
  },
  overlap: async (userId: string) =>
    (await axios.get(`${BASE}/overlap/${userId}`, { headers: headers() })).data as {
      needed: boolean;
      decision: 'hide' | 'continue' | null;
      message?: string;
    },
  decideOverlap: async (targetUserId: string, decision: 'hide' | 'continue') =>
    (await axios.post(`${BASE}/overlap`, { targetUserId, decision }, { headers: headers() })).data,
  hint: async () =>
    (await axios.get(`${BASE}/hint`, { headers: headers() })).data as {
      hint: NearbyHint | null;
      incomingCount: number;
      mutual: Array<{ id: string; name: string; username: string; profilePicture: string | null; prompt: string }>;
    },
  wave: async () => (await axios.post(`${BASE}/wave`, {}, { headers: headers() })).data,
  growth: async () =>
    (await axios.get(`${BASE}/growth`, { headers: headers() })).data as {
      people: GrowthAlly[];
      icebreakers: Array<{ id: string; label: string; text: string }>;
    },
};

export async function sha256Hex(value: string): Promise<string> {
  const digits = value.replace(/\D/g, '');
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(digits));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
