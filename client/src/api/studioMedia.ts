import axios from 'axios';
import { API_BASE, MEDIA_API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function mediaApiRoot(): string {
  return (MEDIA_API_BASE || API_BASE).replace(/\/+$/, '');
}

export type StudioMediaType = 'IMAGE' | 'VIDEO';
export type StudioFeatureTag = 'prompt' | 'challenge' | 'profile' | 'conversation';

export interface StudioMediaItem {
  id: string;
  uploadedByAdminId: string;
  mediaType: StudioMediaType;
  mediaUrl: string;
  thumbnailUrl: string | null;
  title: string;
  caption: string;
  featureTag: StudioFeatureTag;
  vibeTag: string;
  isPinned: boolean;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
}

export const studioMediaAPI = {
  publisher: async () => {
    const response = await axios.get(`${API_BASE}/api/studio/publisher`, { headers: headers() });
    return response.data as { role: 'USER' | 'GUIDE' | 'ADMIN'; canPublish: boolean };
  },
  feed: async (all = false) => {
    const response = await axios.get(`${API_BASE}/api/studio/media`, {
      headers: headers(),
      params: all ? { all: 1 } : undefined,
    });
    return response.data as { items: StudioMediaItem[] };
  },
  publish: async (payload: {
    mediaUrl: string;
    mediaType: StudioMediaType;
    thumbnailUrl?: string | null;
    title: string;
    caption: string;
    featureTag: StudioFeatureTag;
    vibeTag: string;
    isPinned: boolean;
    publishImmediately: boolean;
  }) => {
    const response = await axios.post(`${API_BASE}/api/studio/media`, payload, { headers: headers() });
    return response.data as { item: StudioMediaItem };
  },
  patch: async (id: string, payload: Partial<Pick<StudioMediaItem, 'title' | 'caption' | 'featureTag' | 'vibeTag' | 'isPinned' | 'isActive'>>) => {
    const response = await axios.patch(`${API_BASE}/api/studio/media/${id}`, payload, { headers: headers() });
    return response.data as { item: StudioMediaItem };
  },
  remove: async (id: string) => {
    await axios.delete(`${API_BASE}/api/studio/media/${id}`, { headers: headers() });
  },
  use: async (id: string) => {
    const response = await axios.post(`${API_BASE}/api/studio/media/${id}/use`, {}, { headers: headers() });
    return response.data as { item: StudioMediaItem };
  },
};

export async function uploadStudioFile(file: Blob): Promise<{ url: string; mediaType: StudioMediaType; thumbnailUrl: string | null }> {
  const mime = file.type || 'application/octet-stream';
  const base = mediaApiRoot();
  const endpoint = base ? `${base}/api/studio/upload-file` : '/api/studio/upload-file';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 300_000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        ...headers(),
        'Content-Type': mime,
        'X-Upload-Content-Type': mime,
      },
      body: file,
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = typeof data?.error === 'string' ? data.error : `Upload failed (HTTP ${res.status})`;
      throw new Error(err);
    }
    if (!data?.url || typeof data.url !== 'string') throw new Error('Upload failed — no URL returned');
    return {
      url: data.url,
      mediaType: data.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
      thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : null,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Upload timed out. Check your connection and try again.');
    }
    if (err instanceof TypeError) {
      throw new Error("Can't reach the server. Check your connection and try again.");
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}
