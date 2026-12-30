import axios from 'axios';
import { API_BASE } from '../../api/config';
import { demoAPI, isDemoMode } from './demoMode';
import type { ActivityIdea, ActivityPlan, GlowupPublic, GuideChatTurn, RadarPublicProfile, RadarScanResult } from './types';

const BASE = `${API_BASE}/api/social-suite`;

const liveSocialSuiteAPI = {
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

async function demoChat(message: string, history: GuideChatTurn[]) {
  try {
    const live = await liveSocialSuiteAPI.chat(message, history);
    if (live?.reply) return live;
  } catch {
    /* live coach unavailable; use the in-memory fallback */
  }
  return {
    reply: demoAPI.coachFallback(message),
    source: 'local' as const,
    radarNearby: demoAPI.nearbyNow(),
  };
}

export const socialSuiteAPI = {
  getRadar: async () => (isDemoMode() ? demoAPI.getRadar() : liveSocialSuiteAPI.getRadar()),
  saveRadar: async (payload: Partial<RadarPublicProfile>) =>
    isDemoMode() ? demoAPI.saveRadar(payload) : liveSocialSuiteAPI.saveRadar(payload),
  pingLocation: async (lat: number, lon: number) =>
    isDemoMode() ? demoAPI.pingLocation(lat, lon) : liveSocialSuiteAPI.pingLocation(lat, lon),
  scan: async () => (isDemoMode() ? demoAPI.scan() : liveSocialSuiteAPI.scan()),
  simulateNearby: async () => (isDemoMode() ? demoAPI.simulateNearby() : liveSocialSuiteAPI.simulateNearby()),
  activities: async (category?: string, budget?: string) =>
    isDemoMode() ? demoAPI.activities(category, budget) : liveSocialSuiteAPI.activities(category, budget),
  chat: async (message: string, history: GuideChatTurn[]) =>
    isDemoMode() ? demoChat(message, history) : liveSocialSuiteAPI.chat(message, history),
  listGlowup: async () => (isDemoMode() ? demoAPI.listGlowup() : liveSocialSuiteAPI.listGlowup()),
  createGlowup: async (toUserId: string, suggestions: string[]) =>
    isDemoMode() ? demoAPI.createGlowup(toUserId, suggestions) : liveSocialSuiteAPI.createGlowup(toUserId, suggestions),
  respondGlowup: async (id: string, accept: boolean) =>
    isDemoMode() ? demoAPI.respondGlowup(id, accept) : liveSocialSuiteAPI.respondGlowup(id, accept),
  saveGlowupSuggestions: async (id: string, suggestions: string[]) =>
    isDemoMode() ? demoAPI.saveGlowupSuggestions(id, suggestions) : liveSocialSuiteAPI.saveGlowupSuggestions(id, suggestions),
  buildGlowupGuide: async (id: string) => {
    if (!isDemoMode()) return liveSocialSuiteAPI.buildGlowupGuide(id);
    const prompt = demoAPI.guidePrompt(id);
    const chat = await demoChat(prompt, [{ role: 'user', content: prompt }]);
    return demoAPI.buildGlowupGuide(id, chat.reply);
  },
  completeGlowup: async (id: string) => (isDemoMode() ? demoAPI.completeGlowup(id) : liveSocialSuiteAPI.completeGlowup(id)),
  voteGlowup: async (id: string, vote: 'match' | 'pass') =>
    isDemoMode() ? demoAPI.voteGlowup(id, vote) : liveSocialSuiteAPI.voteGlowup(id, vote),
  savePlan: async (ideaId: string) => (isDemoMode() ? demoAPI.savePlan(ideaId) : liveSocialSuiteAPI.savePlan(ideaId)),
  simulateOtherAccept: async (id: string) => demoAPI.simulateOtherAccept(id),
  simulateOtherVote: async (id: string, vote: 'match' | 'pass') => demoAPI.simulateOtherVote(id, vote),
};
