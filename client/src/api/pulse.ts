import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const APP_VERSION = '1.0.0';

export type PulseSentiment = 'loving' | 'good' | 'needs_improvement';

export interface AppConfigResponse {
  featureFlags: Record<string, boolean>;
  rawFlags?: Record<string, { enabled: boolean; audience: 'all' | 'staff' | 'off' }>;
  minSupportedVersion: string;
  latestVersion: string;
  whatsNewBanner: { active: boolean; title: string; description: string };
  updateAvailable: boolean;
  updateRequired: boolean;
  role: 'USER' | 'GUIDE' | 'ADMIN';
}

export const pulseAPI = {
  pingSession: async () => {
    const response = await axios.post(`${API_BASE}/api/pulse/session`, {}, { headers: headers() });
    return response.data as { sessionCount: number };
  },
  status: async () => {
    const response = await axios.get(`${API_BASE}/api/pulse/status`, { headers: headers() });
    return response.data as { show: boolean; ageDays: number; sessionCount: number };
  },
  submit: async (payload: { sentiment: PulseSentiment; wishText: string; categoryTag?: string; source?: 'pulse' | 'settings' }) => {
    const response = await axios.post(`${API_BASE}/api/pulse/feedback`, payload, { headers: headers() });
    return response.data;
  },
  dismiss: async () => {
    await axios.post(`${API_BASE}/api/pulse/dismiss`, {}, { headers: headers() });
  },
  config: async () => {
    const response = await axios.get(`${API_BASE}/api/config`, {
      headers: headers(),
      params: { version: APP_VERSION },
    });
    return response.data as AppConfigResponse;
  },
};

export const staffAPI = {
  me: async () => {
    const response = await axios.get(`${API_BASE}/api/staff/me`, { headers: headers() });
    return response.data as { role: 'USER' | 'GUIDE' | 'ADMIN'; isAdmin: boolean; isGuide: boolean };
  },
  inbox: async () => {
    const response = await axios.get(`${API_BASE}/api/staff/inbox`, { headers: headers() });
    return response.data as {
      feedback: Array<{ id: string; sentiment: string; wishText: string; categoryTag: string | null; status: string; flaggedUrgent: boolean }>;
      reports: Array<{ id: string; category: string; description: string; status: string; reportedUserId: string }>;
      tickets: Array<{ id: string; category: string; summary: string; priority: string; status: string }>;
    };
  },
  updateFeedback: async (id: string, patch: { status?: string; categoryTag?: string; flaggedUrgent?: boolean }) => {
    const response = await axios.patch(`${API_BASE}/api/staff/feedback/${id}`, patch, { headers: headers() });
    return response.data;
  },
  updateReport: async (id: string, status: string) => {
    const response = await axios.patch(`${API_BASE}/api/staff/reports/${id}`, { status }, { headers: headers() });
    return response.data;
  },
};

export const adminOpsAPI = {
  searchUsers: async (q: string) => {
    const response = await axios.get(`${API_BASE}/api/admin/users`, { headers: headers(), params: { q } });
    return response.data as { users: Array<{ id: string; name: string; email: string; username: string; role: string }> };
  },
  setRole: async (userId: string, role: 'USER' | 'GUIDE') => {
    const response = await axios.post(`${API_BASE}/api/admin/roles`, { targetUserId: userId, role }, { headers: headers() });
    return response.data;
  },
  feedback: async (status?: string) => {
    const response = await axios.get(`${API_BASE}/api/admin/feedback`, { headers: headers(), params: status ? { status } : {} });
    return response.data as { feedback: Array<{ id: string; userId: string; sentiment: string; wishText: string; categoryTag: string | null; status: string; flaggedUrgent: boolean; createdAt: string }> };
  },
  updateFeedback: async (id: string, patch: { status?: string; categoryTag?: string; flaggedUrgent?: boolean }) => {
    const response = await axios.patch(`${API_BASE}/api/admin/feedback/${id}`, patch, { headers: headers() });
    return response.data;
  },
  saveConfig: async (payload: Record<string, unknown>) => {
    const response = await axios.put(`${API_BASE}/api/admin/config`, payload, { headers: headers() });
    return response.data;
  },
  safetyQueue: async () => {
    const response = await axios.get(`${API_BASE}/api/admin/safety-queue`, { headers: headers() });
    return response.data as {
      reports: Array<{ id: string; category: string; description: string; status: string }>;
      tickets: Array<{ id: string; category: string; summary: string; priority: string }>;
    };
  },
  updateReport: async (id: string, status: string) => {
    const response = await axios.patch(`${API_BASE}/api/admin/reports/${id}`, { status }, { headers: headers() });
    return response.data;
  },
  pendingStreakActivities: async () => {
    const response = await axios.get(`${API_BASE}/api/admin/streak-activities/pending`, { headers: headers() });
    return response.data as { activities: Array<{ id: string; title: string; description: string; creatorName: string | null; audience: string }> };
  },
  decideStreakActivity: async (id: string, status: 'approved' | 'rejected') => {
    const response = await axios.post(`${API_BASE}/api/admin/streak-activities/${id}/decide`, { status }, { headers: headers() });
    return response.data;
  },
};
