import axios from 'axios';
import { API_BASE } from './config';
import { getAuthToken } from '../lib/authStorage';

function headers() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const BASE = `${API_BASE}/api/video-discovery`;

export type VideoKind = 'personal' | 'goals';

export interface VideoComment {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  content: string;
  replyToId: string | null;
  replyToUserName: string | null;
  createdAt: string;
}

export interface VideoFeedPost {
  id: string;
  userId: string;
  kind: VideoKind;
  mediaUrl: string;
  caption: string;
  narration: string | null;
  createdAt: string;
  author: { id: string; name: string; profilePicture: string | null; city: string | null };
  comments: VideoComment[];
  commentCount: number;
  watched: boolean;
  decision: 'chat' | 'reject' | null;
}

export interface VideoFeedState {
  featuredMode: VideoKind;
  mode: VideoKind;
  goalsFeatured: boolean;
  rejectStreak: number;
  override: { userId: string; prompt: string } | null;
  posts: VideoFeedPost[];
  mine: VideoFeedPost[];
}

export interface DailyPrompt {
  id: string;
  text: string;
}

export interface DailyReelCard {
  id: string;
  userId: string;
  promptId: string;
  promptText: string;
  mediaUrl: string;
  mediaType: 'photo' | 'video';
  caption: string;
  day: string;
  createdAt: string;
  author: { id: string; name: string; profilePicture: string | null; city: string | null };
}

export interface ReelMatchCard {
  userId: string;
  otherUserId: string;
  status: 'active' | 'vault' | 'cleared';
  score: number;
  name: string;
  profilePicture: string | null;
  blurred: boolean;
}

export interface DailyReelState {
  day: string;
  prompt: DailyPrompt;
  prompts: DailyPrompt[];
  activeLimit: number;
  reels: DailyReelCard[];
  mine: DailyReelCard[];
  activeMatches: ReelMatchCard[];
  potentialMatches: ReelMatchCard[];
  vaultCount: number;
}

export const videoDiscoveryAPI = {
  feed: async (mode?: VideoKind) => {
    const res = await axios.get(`${BASE}/feed`, { headers: headers(), params: mode ? { mode } : {} });
    return res.data as VideoFeedState;
  },
  post: async (payload: { kind: VideoKind; mediaUrl: string; caption: string; narration?: string; selfieConfirmed: boolean }) => {
    const res = await axios.post(`${BASE}/posts`, payload, { headers: headers() });
    return res.data as VideoFeedPost;
  },
  open: async (id: string) => {
    const res = await axios.get(`${BASE}/posts/${id}`, { headers: headers() });
    return res.data as VideoFeedPost;
  },
  comment: async (id: string, content: string, replyToId?: string | null) => {
    const res = await axios.post(`${BASE}/posts/${id}/comments`, { content, replyToId }, { headers: headers() });
    return res.data as VideoFeedPost;
  },
  watch: async (id: string) => {
    const res = await axios.post(`${BASE}/posts/${id}/watch`, {}, { headers: headers() });
    return res.data as VideoFeedPost;
  },
  decide: async (id: string, action: 'chat' | 'reject') => {
    const res = await axios.post(`${BASE}/posts/${id}/decide`, { action }, { headers: headers() });
    return res.data as {
      post: VideoFeedPost;
      chatUserId: string | null;
      prompt: string | null;
      override: { userId: string; name: string; prompt: string } | null;
      rejectStreak?: number;
    };
  },
  reels: async () => {
    const res = await axios.get(`${BASE}/reels`, { headers: headers() });
    return res.data as DailyReelState;
  },
  postReel: async (payload: { promptId: string; mediaUrl: string; mediaType: 'photo' | 'video'; caption?: string }) => {
    const res = await axios.post(`${BASE}/reels`, payload, { headers: headers() });
    return res.data as DailyReelState;
  },
  interactMatch: async (otherUserId: string) => {
    const res = await axios.post(`${BASE}/reels/matches/${otherUserId}/interact`, {}, { headers: headers() });
    return res.data as DailyReelState;
  },
  clearMatch: async (otherUserId: string) => {
    const res = await axios.post(`${BASE}/reels/matches/${otherUserId}/clear`, {}, { headers: headers() });
    return res.data as DailyReelState;
  },
};
