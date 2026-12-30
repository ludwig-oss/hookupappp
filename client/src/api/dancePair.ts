import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const HUB = `${API_BASE}/api/hub`;

export type DanceGenre =
  | 'disco'
  | 'hiphop'
  | 'house'
  | 'pop'
  | 'rnb'
  | 'latin'
  | 'afrobeats'
  | 'dancehall'
  | 'rock'
  | 'kpop'
  | 'amapiano'
  | 'country';

export interface DanceMove {
  id: string;
  name: string;
  decade: string;
  year: number;
  genres: DanceGenre[];
  cue: string;
  steps?: string[];
}

export interface DanceCandidate {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  reason: 'nearby-type' | 'potential' | 'nearby';
  reasonLabel: string;
  distanceLabel: string;
}

export interface DancePairView {
  id: string;
  music: string;
  reason: string;
  stage: string;
  prompt: string;
  messages: Array<{ fromUserId: string; text: string; at: string }>;
  talkEndsAt: string | null;
  talkMsLeft: number;
  wingman: boolean;
  followupAt: string | null;
  partner: { id: string; name: string; username: string; profilePicture: string | null };
  myAgree: boolean | null;
  theirAgree: boolean | null;
  myStyle: 'challenge' | 'together' | null;
  theirStyle: 'challenge' | 'together' | null;
  myMoveId: string | null;
  theirMoveId: string | null;
  myFollowup: boolean | null;
  theirFollowup: boolean | null;
}

export interface DanceState {
  genres: Array<{ id: DanceGenre; label: string }>;
  moves: DanceMove[];
  allMoves: DanceMove[];
  lock: { misses: number; lockedUntil: string | null; message: string | null };
  pair: DancePairView | null;
  candidate: DanceCandidate | null;
}

export const dancePairAPI = {
  state: async (music?: string) => {
    const response = await axios.get(`${HUB}/dance`, { headers: headers(), params: music ? { music } : {} });
    return response.data as DanceState;
  },
  start: async (music: string, partnerId?: string) => {
    const response = await axios.post(`${HUB}/dance/start`, { music, partnerId }, { headers: headers() });
    return response.data as DanceState;
  },
  agree: async (id: string, yes: boolean) => {
    const response = await axios.post(`${HUB}/dance/${id}/agree`, { yes }, { headers: headers() });
    return response.data as DanceState;
  },
  style: async (id: string, style: 'challenge' | 'together') => {
    const response = await axios.post(`${HUB}/dance/${id}/style`, { style }, { headers: headers() });
    return response.data as DanceState;
  },
  move: async (id: string, moveId: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/move`, { moveId }, { headers: headers() });
    return response.data as DanceState;
  },
  message: async (id: string, text: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/message`, { text }, { headers: headers() });
    return response.data as DanceState;
  },
  smoke: async (id: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/smoke`, {}, { headers: headers() });
    return response.data as DanceState;
  },
  talk: async (id: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/talk`, {}, { headers: headers() });
    return response.data as DanceState;
  },
  prompt: async (id: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/prompt`, {}, { headers: headers() });
    return response.data as DanceState;
  },
  eject: async (id: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/eject`, {}, { headers: headers() });
    return response.data as DanceState;
  },
  followup: async (id: string, continueTalking: boolean) => {
    const response = await axios.post(`${HUB}/dance/${id}/followup`, { continueTalking }, { headers: headers() });
    return response.data as DanceState;
  },
  miss: async (id: string) => {
    const response = await axios.post(`${HUB}/dance/${id}/miss`, {}, { headers: headers() });
    return response.data as DanceState;
  },
};
