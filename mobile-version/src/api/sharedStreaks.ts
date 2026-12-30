import axios from 'axios';
import { API_BASE } from './config';

const BASE = `${API_BASE}/api/streaks`;

export type StreakKind = 'friend' | 'couple';
export type GameKind =
  | 'two_truths'
  | 'would_you_rather'
  | 'vibe_check'
  | 'wingman'
  | 'twenty_questions'
  | 'compatibility'
  | 'date_night'
  | 'gratitude'
  | 'doodle'
  | 'prompt';

export interface SharedActivity {
  id: string;
  title: string;
  description: string;
  audience: 'friend' | 'couple' | 'both';
  category: string;
  gameKind: GameKind;
  monthBatch: string;
  status: string;
  source: 'catalog' | 'community';
  creatorUserId: string | null;
  creatorName: string | null;
  payload: Record<string, unknown>;
  timesPlayed: number;
}

export interface EligiblePartner {
  id: string;
  name: string;
  username: string;
  profilePicture: string | null;
  kinds: StreakKind[];
  reason: string;
}

export interface StreakCard {
  streak: {
    id: string;
    kind: StreakKind;
    status: 'pending' | 'active' | 'ended';
    streakCount: number;
    longestStreak: number;
    freezeTokens: number;
    freezeUntil: string | null;
    windowExpiresAt: string | null;
    recoverUntil: string | null;
    previousStreak: number;
  };
  partner: { id: string; name: string; username: string; profilePicture: string | null };
  incoming: boolean;
  outgoing: boolean;
  frozen: boolean;
  recovering: boolean;
  urgency: 'calm' | 'soon' | 'urgent' | 'critical' | 'expired';
  msRemaining: number;
  session: {
    myDone: boolean;
    partnerDone: boolean;
    myPayload: Record<string, unknown> | null;
    partnerPayload: Record<string, unknown> | null;
    completedAt: string | null;
  } | null;
  activity: SharedActivity | null;
}

export interface StreakDashboard {
  monthBatch: string;
  monthActivityCount: number;
  partners: EligiblePartner[];
  streaks: StreakCard[];
  community: SharedActivity[];
  mySuggestions: SharedActivity[];
  featured: SharedActivity[];
}

export interface PlayState {
  streak: StreakCard['streak'];
  activity: SharedActivity;
  session: StreakCard['session'] & { id?: string };
  reveal: boolean;
  recovering: boolean;
}

export const sharedStreaksAPI = {
  dashboard: async () => {
    const res = await axios.get(BASE);
    return res.data as StreakDashboard;
  },
  request: async (otherUserId: string, kind: StreakKind) => {
    const res = await axios.post(`${BASE}/request`, { otherUserId, kind });
    return res.data as { streak: StreakCard['streak'] };
  },
  accept: async (id: string) => {
    const res = await axios.post(`${BASE}/${id}/accept`, {});
    return res.data;
  },
  decline: async (id: string) => {
    await axios.post(`${BASE}/${id}/decline`, {});
  },
  freeze: async (id: string) => {
    const res = await axios.post(`${BASE}/${id}/freeze`, {});
    return res.data;
  },
  play: async (id: string, activityId?: string) => {
    const res = await axios.get(`${BASE}/${id}/play`, { params: activityId ? { activityId } : {} });
    return res.data as PlayState;
  },
  submit: async (id: string, payload: Record<string, unknown>) => {
    const res = await axios.post(`${BASE}/${id}/play`, payload);
    return res.data as PlayState & { reveal: boolean };
  },
  suggest: async (body: Record<string, unknown>) => {
    const res = await axios.post(`${BASE}/suggest`, body);
    return res.data as { activity: SharedActivity };
  },
};
