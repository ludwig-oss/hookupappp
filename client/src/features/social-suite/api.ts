import axios from 'axios';
import { API_BASE } from '../../api/config';
import type { ActivityIdea, ActivityPlan, GlowupPublic, GuideChatTurn, RadarPublicProfile, RadarScanResult } from './types';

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
  listGlowup: async () => {
    const res = await axios.get(`${BASE}/glowup`);
    return (res.data?.challenges || []) as GlowupPublic[];
  },
  createGlowup: async (toUserId: string, suggestions: string[]) => {
    const res = await axios.post(`${BASE}/glowup`, { toUserId, suggestions });
    return res.data as GlowupPublic;
  },
  respondGlowup: async (id: string, accept: boolean) => {
    const res = await axios.post(`${BASE}/glowup/${id}/respond`, { accept });
    return res.data as GlowupPublic;
  },
  saveGlowupSuggestions: async (id: string, suggestions: string[]) => {
    const res = await axios.post(`${BASE}/glowup/${id}/suggestions`, { suggestions });
    return res.data as GlowupPublic;
  },
  buildGlowupGuide: async (id: string) => {
    const res = await axios.post(`${BASE}/glowup/${id}/guide`, {});
    return res.data as GlowupPublic;
  },
  completeGlowup: async (id: string) => {
    const res = await axios.post(`${BASE}/glowup/${id}/complete`, {});
    return res.data as GlowupPublic;
  },
  voteGlowup: async (id: string, vote: 'match' | 'pass') => {
    const res = await axios.post(`${BASE}/glowup/${id}/verdict`, { vote });
    return res.data as GlowupPublic;
  },
  savePlan: async (ideaId: string) => {
    const res = await axios.post(`${BASE}/activity-plans`, { ideaId });
    return res.data as ActivityPlan;
  },
};
