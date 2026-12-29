import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

export type ReviewSentiment = 'loving' | 'okay' | 'needs_work';
export type MilestoneType = 'chat' | 'date_invite' | 'wrapped';

export interface ConciergeAction {
  id: string;
  label: string;
}

export interface SupportChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions: ConciergeAction[];
  escalate: boolean;
  createdAt: string;
}

export interface QuickChip {
  id: string;
  label: string;
  prompt: string;
}

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const supportAPI = {
  reviewStatus: async () => {
    const response = await axios.get(`${API_BASE}/api/review-gate`, { headers: headers() });
    return response.data as {
      storeReviewSubmitted: boolean;
      lastPromptAt: string | null;
      storeUrls: { ios: string; android: string };
    };
  },
  milestone: async (type: MilestoneType) => {
    const response = await axios.post(`${API_BASE}/api/review-gate/milestone`, { type }, { headers: headers() });
    return response.data as { show: boolean; reason?: string; appName?: string };
  },
  sentiment: async (sentiment: ReviewSentiment, note?: string) => {
    const response = await axios.post(
      `${API_BASE}/api/review-gate/sentiment`,
      { sentiment, note },
      { headers: headers() }
    );
    return response.data as {
      path: 'store' | 'support';
      preload?: string;
      storeUrls?: { ios: string; android: string };
    };
  },
  storeDone: async () => {
    await axios.post(`${API_BASE}/api/review-gate/store-done`, {}, { headers: headers() });
  },
  feedback: async (body: string, sentiment: ReviewSentiment) => {
    const response = await axios.post(
      `${API_BASE}/api/feedback`,
      { body, sentiment, source: 'review_gate' },
      { headers: headers() }
    );
    return response.data;
  },
  history: async () => {
    const response = await axios.get(`${API_BASE}/api/support-chat`, { headers: headers() });
    return response.data as { messages: SupportChatMessage[]; chips: QuickChip[]; context: string[] };
  },
  ticket: async (summary: string, category?: 'safety' | 'billing' | 'general') => {
    const response = await axios.post(
      `${API_BASE}/api/support-ticket`,
      { summary, category },
      { headers: headers() }
    );
    return response.data as { ticket: { id: string; priority: string } };
  },
};

export async function streamSupportChat(
  message: string,
  onToken: (text: string) => void
): Promise<{ content: string; actions: ConciergeAction[]; escalate: boolean }> {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/support-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message }),
  });
  if (!res.ok || !res.body) {
    throw new Error('Support chat failed');
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  let actions: ConciergeAction[] = [];
  let escalate = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';
    for (const part of parts) {
      const line = part.split('\n').find((l) => l.startsWith('data:'));
      if (!line) continue;
      try {
        const payload = JSON.parse(line.slice(5).trim()) as {
          type: string;
          text?: string;
          message?: SupportChatMessage;
          actions?: ConciergeAction[];
          escalate?: boolean;
          error?: string;
        };
        if (payload.type === 'token' && payload.text) {
          content += payload.text;
          onToken(payload.text);
        }
        if (payload.type === 'meta') {
          content = payload.message?.content || content;
          actions = payload.actions || payload.message?.actions || [];
          escalate = Boolean(payload.escalate || payload.message?.escalate);
        }
        if (payload.type === 'error') throw new Error(payload.error || 'Support chat failed');
      } catch (err) {
        if (err instanceof Error && err.message !== 'Unexpected end of JSON input') throw err;
      }
    }
  }
  return { content, actions, escalate };
}

export function requestReviewMilestone(type: MilestoneType) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('review-gate:milestone', { detail: { type } }));
}
