import axios from 'axios';
import { API_BASE } from './config';

const BASE = `${API_BASE}/api/match-health`;

export type HealthZone = 'full' | 'good' | 'low' | 'critical';

export interface MatchHealthSnapshot {
  percent: number;
  zone: HealthZone;
  idleHours: number;
  graceHours: number;
  refillHint: string;
  alarmDue: boolean;
  alarmActive: boolean;
  alarmOff: boolean;
  snoozeUntil: string | null;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  lastMatchAt: string | null;
  lastChatAt: string | null;
  lastDateAt: string | null;
}

export const matchHealthAPI = {
  get: async () => {
    const res = await axios.get(`${BASE}`);
    return res.data as MatchHealthSnapshot;
  },
  prefs: async (payload: { soundEnabled?: boolean; vibrateEnabled?: boolean }) => {
    const res = await axios.post(`${BASE}/prefs`, payload);
    return res.data as MatchHealthSnapshot;
  },
  snooze: async (minutes = 30) => {
    const res = await axios.post(`${BASE}/snooze`, { minutes });
    return res.data as MatchHealthSnapshot;
  },
  off: async () => {
    const res = await axios.post(`${BASE}/off`);
    return res.data as MatchHealthSnapshot;
  },
  ack: async () => {
    const res = await axios.post(`${BASE}/ack`);
    return res.data as MatchHealthSnapshot;
  },
};
