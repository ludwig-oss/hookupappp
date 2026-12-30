import axios from 'axios';
import { API_BASE } from '../../api/config';
import type { ActivityIdea, GuideChatTurn, RadarPublicProfile, RadarScanResult } from './types';

const BASE = `${API_BASE}/api/social-suite`;

export const socialSuiteAPI = {
  getRadar: async () => {
    const res = await axios.get(`${BASE}/radar`);
    return res.data as RadarPublicProfile;
  },
  saveRadar: async (payload: Partial<RadarPublicProfile>) => {
    const res = await axios.post(`${BASE}/radar`, payload);
    return res.data as RadarPublicProfile;
  },
  pingLocation: async (lat: number, lon: number) => {
    const res = await axios.post(`${BASE}/radar/location`, { lat, lon });
    return res.data as RadarPublicProfile;
  },
  scan: async () => {
    const res = await axios.get(`${BASE}/radar/scan`);
    return res.data as RadarScanResult;
  },
  simulateNearby: async () => {
    const res = await axios.post(`${BASE}/radar/simulate-nearby`, {});
    return res.data as RadarScanResult;
  },
  activities: async (category?: string, budget?: string) => {
    const res = await axios.get(`${BASE}/activities`, { params: { category, budget } });
    return (res.data?.ideas || []) as ActivityIdea[];
  },
  chat: async (message: string, history: GuideChatTurn[]) => {
    const res = await axios.post(`${BASE}/guide/chat`, { message, history });
    return res.data as { reply: string; source: 'llm' | 'local'; radarNearby: boolean };
  },
};
