import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const BASE = `${API_BASE}/api/match-health`;

export type HealthZone = 'full' | 'good' | 'low' | 'critical';

export interface MatchHealthSnapshot {
  percent: number;
  zone: HealthZone;
  lastActivityAt: string | null;
  lastMatchAt: string | null;
  lastChatAt: string | null;
  lastDateAt: string | null;
  idleHours: number;
  graceHours: number;
  refillHint: string;
  alarmDue: boolean;
  alarmActive: boolean;
  alarmOff: boolean;
  snoozeUntil: string | null;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  shortcuts: Array<{ id: 'voicespeed' | 'dailyreels'; label: string }>;
}

export const matchHealthAPI = {
  get: async () => {
    const res = await axios.get(`${BASE}`, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
  prefs: async (payload: { soundEnabled?: boolean; vibrateEnabled?: boolean }) => {
    const res = await axios.post(`${BASE}/prefs`, payload, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
  snooze: async (minutes = 30) => {
    const res = await axios.post(`${BASE}/snooze`, { minutes }, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
  off: async () => {
    const res = await axios.post(`${BASE}/off`, {}, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
  ack: async () => {
    const res = await axios.post(`${BASE}/ack`, {}, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
  simulateIdle: async (hours = 36) => {
    const res = await axios.post(`${BASE}/simulate-idle`, { hours }, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
  clearSimulation: async () => {
    const res = await axios.post(`${BASE}/simulate-idle`, { clear: true }, { headers: headers() });
    return res.data as MatchHealthSnapshot;
  },
};
