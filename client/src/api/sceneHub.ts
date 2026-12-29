import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const HUB = `${API_BASE}/api/hub`;

export type LiveSceneMode = 'nightlife' | 'study' | 'gym' | 'campus' | 'errands';

export interface MomentumStatus {
  percent: number;
  picks: boolean;
  opener: boolean;
  reply: boolean;
  scene: boolean;
  connectionStreak: number;
  streakFreezeUntil: string | null;
  extraChatSlotUntil: string | null;
  reviveTokens: number;
  spotlightUntil: string | null;
}

export interface LiveSceneStatus {
  mode: LiveSceneMode;
  venueLabel: string | null;
  detail: string | null;
  musicPref: string | null;
  expiresAt: string;
}

export interface ScenePerson {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  mode: LiveSceneMode;
  venueLabel: string | null;
  detail: string | null;
  musicPref: string | null;
  campusVerified: boolean;
  distanceLabel: string;
}

export interface SceneChallenge {
  id: string;
  fromUserId: string;
  toUserId: string | null;
  kind: 'dance' | 'dj_duel' | 'coffee_break';
  prompt: string;
  status: string;
}

export const sceneHubAPI = {
  momentum: async () => {
    const response = await axios.get(`${HUB}/momentum`, { headers: headers() });
    return response.data as MomentumStatus;
  },
  freezeStreak: async () => {
    const response = await axios.post(`${HUB}/momentum/freeze`, {}, { headers: headers() });
    return response.data as { streakFreezeUntil: string };
  },
  scene: async () => {
    const response = await axios.get(`${HUB}/scene`, { headers: headers() });
    return response.data as { scene: LiveSceneStatus | null; people: ScenePerson[]; challenges: SceneChallenge[] };
  },
  checkIn: async (payload: { mode: LiveSceneMode; venueLabel?: string; detail?: string; musicPref?: string }) => {
    const response = await axios.post(`${HUB}/scene`, payload, { headers: headers() });
    return response.data as { scene: LiveSceneStatus };
  },
  clearScene: async () => {
    await axios.post(`${HUB}/scene/clear`, {}, { headers: headers() });
  },
  challenge: async (payload: { kind: SceneChallenge['kind']; prompt?: string; toUserId?: string }) => {
    const response = await axios.post(`${HUB}/scene/challenge`, payload, { headers: headers() });
    return response.data as { challenge: SceneChallenge };
  },
  respondChallenge: async (id: string, accept: boolean) => {
    const response = await axios.post(`${HUB}/scene/challenge/${id}`, { accept }, { headers: headers() });
    return response.data as { challenge: SceneChallenge };
  },
  campus: async (email: string) => {
    const response = await axios.post(`${HUB}/campus`, { email }, { headers: headers() });
    return response.data as { campusVerified: boolean };
  },
  missed: async () => {
    const response = await axios.get(`${HUB}/missed`, { headers: headers() });
    return response.data as { people: Array<{ id: string; name: string; username: string; profilePicture: string | null }> };
  },
  recordMissed: async (targetUserId: string) => {
    await axios.post(`${HUB}/missed`, { targetUserId }, { headers: headers() });
  },
  react: async (toUserId: string, sticker: string, note?: string) => {
    const response = await axios.post(`${HUB}/reaction`, { toUserId, sticker, note }, { headers: headers() });
    return response.data;
  },
  reactions: async (userId: string) => {
    const response = await axios.get(`${HUB}/reaction/${userId}`, { headers: headers() });
    return response.data as { reactions: Array<{ id: string; sticker: string; note: string | null }> };
  },
  doubleDate: async () => {
    const response = await axios.get(`${HUB}/double-date`, { headers: headers() });
    return response.data as { links: Array<{ id: string; userA: string; userB: string; status: string }> };
  },
  requestDoubleDate: async (username: string) => {
    const response = await axios.post(`${HUB}/double-date`, { username }, { headers: headers() });
    return response.data;
  },
  respondDoubleDate: async (id: string, accept: boolean) => {
    const response = await axios.post(`${HUB}/double-date/${id}`, { accept }, { headers: headers() });
    return response.data;
  },
  revokeSessions: async () => {
    const response = await axios.post(`${API_BASE}/api/security/revoke-sessions`, {}, { headers: headers() });
    return response.data as { ok: boolean };
  },
};
