import axios from 'axios';
import { API_BASE } from './config';

const BASE = `${API_BASE}/api/video-discovery`;

export type VideoKind = 'personal' | 'goals';

export interface VideoComment {
  id: string;
  userName: string;
  content: string;
  replyToId: string | null;
  replyToUserName: string | null;
}

export interface VideoFeedPost {
  id: string;
  userId: string;
  kind: VideoKind;
  mediaUrl: string;
  caption: string;
  narration: string | null;
  author: { id: string; name: string; profilePicture: string | null };
  comments: VideoComment[];
  commentCount: number;
}

export interface VideoFeedState {
  featuredMode: VideoKind;
  mode: VideoKind;
  goalsFeatured: boolean;
  rejectStreak: number;
  override: { userId: string; prompt: string } | null;
  posts: VideoFeedPost[];
}

export interface DailyReelState {
  prompt: { id: string; text: string };
  prompts: Array<{ id: string; text: string }>;
  activeLimit: number;
  reels: Array<{
    id: string;
    mediaUrl: string;
    mediaType: 'photo' | 'video';
    promptText: string;
    caption: string;
    author: { name: string };
  }>;
  activeMatches: Array<{ otherUserId: string; name: string }>;
  potentialMatches: Array<{ otherUserId: string }>;
  vaultCount: number;
}

export const videoDiscoveryAPI = {
  feed: async (mode?: VideoKind) => {
    const res = await axios.get(`${BASE}/feed`, { params: mode ? { mode } : {} });
    return res.data as VideoFeedState;
  },
  post: async (payload: { kind: VideoKind; mediaUrl: string; caption: string; narration?: string; selfieConfirmed: boolean }) => {
    const res = await axios.post(`${BASE}/posts`, payload);
    return res.data as VideoFeedPost;
  },
  watch: async (id: string) => {
    const res = await axios.post(`${BASE}/posts/${id}/watch`, {});
    return res.data as VideoFeedPost;
  },
  comment: async (id: string, content: string, replyToId?: string | null) => {
    const res = await axios.post(`${BASE}/posts/${id}/comments`, { content, replyToId });
    return res.data as VideoFeedPost;
  },
  decide: async (id: string, action: 'chat' | 'reject') => {
    const res = await axios.post(`${BASE}/posts/${id}/decide`, { action });
    return res.data as { chatUserId: string | null; override: { userId: string; name: string; prompt: string } | null };
  },
  reels: async () => {
    const res = await axios.get(`${BASE}/reels`);
    return res.data as DailyReelState;
  },
  postReel: async (payload: { promptId: string; mediaUrl: string; mediaType: 'photo' | 'video'; caption?: string }) => {
    const res = await axios.post(`${BASE}/reels`, payload);
    return res.data as DailyReelState;
  },
  interactMatch: async (otherUserId: string) => {
    const res = await axios.post(`${BASE}/reels/matches/${otherUserId}/interact`, {});
    return res.data as DailyReelState;
  },
  clearMatch: async (otherUserId: string) => {
    const res = await axios.post(`${BASE}/reels/matches/${otherUserId}/clear`, {});
    return res.data as DailyReelState;
  },
};
