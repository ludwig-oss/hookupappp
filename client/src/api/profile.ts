import axios from 'axios';
import { API_BASE, MEDIA_API_BASE } from './config';
import { getAuthToken, getAuthUserRaw } from '../lib/authStorage';

const API_URL = `${API_BASE}/api/profile`;
const MEDIA_API_URL = `${MEDIA_API_BASE || API_BASE}/api/profile`;

function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  if (token) return { Authorization: `Bearer ${token}` };
  return {};
}

export interface PhotoLockStatus {
  photoVerifiedAt: string | null;
  createdAt: string;
  deadlineAt: string;
  locked: boolean;
  daysUntilDeadline: number;
  hasProfilePicture: boolean;
  message: string;
}

export interface ProfileData {
  id: string;
  email: string;
  name: string;
  username: string;
  profilePicture: string | null;
  profileSetupComplete: boolean;
  hasBackupPassword?: boolean;
  hasGoogleAuth?: boolean;
  isPaused?: boolean;
  gender?: string;
  city?: string;
  country?: string;
  age?: number;
  /** ISO date when user completed selfie verification (anti-catfish). Shown as green badge. */
  photoVerifiedAt?: string | null;
  isVerified?: boolean;
  relationshipIntent?: string | null;
  voicePrompt?: { url: string; durationSec: number; promptText: string } | null;
  interests?: string[];
  greenFlags?: Array<{ friendName: string; note: string }>;
  smoking?: string | null;
  drinking?: string | null;
  hasKids?: string | null;
  role?: 'USER' | 'GUIDE' | 'ADMIN';
  isAppGuide?: boolean;
  partnershipStyle?: string | null;
  partnershipStyleLabel?: string | null;
  roadmapGoals?: Array<{ title: string; progress: number }>;
  effortBadges?: string[];
  alignment?: {
    alignment: number;
    reliability: number;
    label: string;
    sharedDirection?: string[];
  } | null;
  blindVibeEnabled?: boolean;
  createdAt?: string | null;
  photoLock?: PhotoLockStatus | null;
  /** When viewing another user's profile: true if they are in an active relationship. */
  inRelationship?: boolean;
  highlights: Array<{
    id: string;
    title?: string;
    items?: Array<{
      id: string;
      imageUrl: string;
      mediaType?: 'image' | 'video';
      createdAt: string;
    }>;
    imageUrl?: string; // Backward compatibility
    coverImage?: string;
    createdAt: string;
  }>;
  stories?: Array<{
    id: string;
    mediaUrl: string;
    mediaType: 'image' | 'video';
    createdAt: string;
    expiresAt: string;
    audience: 'all' | 'closeFriends';
  }>;
  /** Only present on your own profile. */
  closeFriendIds?: string[];
  disappearingPhotos: Array<{
    id: string;
    imageUrl: string;
    createdAt: string;
    views: Array<{
      userId: string;
      viewedAt: string;
    }>;
  }>;
}

export const profileAPI = {
  /** Get current user's full profile (requires Authorization header). Use after login to sync from server. */
  getCurrentUser: async (): Promise<ProfileData> => {
    // Same origin as signup/login so a just-created session is not fetched from a
    // different host (Render) that can 404/CORS-fail and wipe the new account.
    const response = await axios.get(`${API_URL}/me`, { headers: getAuthHeaders() });
    return response.data;
  },

  getUserProfile: async (userId: string): Promise<ProfileData> => {
    try {
      // Same origin/proxy as /me and chat — MEDIA_API_URL hits Render directly in
      // production and can CORS-fail or 404 while the rest of the app still works.
      const response = await axios.get(`${API_URL}/${userId}`, { headers: getAuthHeaders() });
      return response.data;
    } catch (err: any) {
      // Only fall back to /me when this really is the signed-in user — never swap in
      // your own profile when someone else's page failed to load.
      const lookingAtSelf = (() => {
        try {
          const raw = getAuthUserRaw();
          const me = raw ? JSON.parse(raw) : null;
          return me?.id && String(me.id) === String(userId);
        } catch {
          return false;
        }
      })();
      if (lookingAtSelf && (err.response?.status === 404 || err.response?.status === 400)) {
        try {
          const meResponse = await axios.get(`${API_URL}/me`, { headers: getAuthHeaders() });
          return meResponse.data;
        } catch {
          throw err;
        }
      }
      throw err;
    }
  },

  uploadProfilePicture: async (imageBase64OrDataUrl: string, userId: string): Promise<{ profilePicture: string; photoVerifiedAt?: string | null }> => {
    const response = await axios.post(`${MEDIA_API_URL}/picture`, { image: imageBase64OrDataUrl, userId }, { headers: getAuthHeaders() });
    return response.data;
  },

  /** Submit a live selfie that must match the visible profile photo. */
  submitPhotoVerification: async (
    userId: string,
    selfieImages: string[],
    extras?: { faceDescriptor: number[]; profileFaceDescriptor: number[] }
  ): Promise<{ photoVerifiedAt: string; photoLock?: PhotoLockStatus }> => {
    const response = await axios.post(
      `${API_URL}/verify-photo`,
      { userId, selfieImages, ...(extras || {}) },
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  getPhotoLock: async (): Promise<PhotoLockStatus> => {
    const response = await axios.get(`${API_URL}/photo-lock`, { headers: getAuthHeaders() });
    return response.data;
  },

  addHighlight: async (mediaBase64OrDataUrl: string, userId: string, highlightId?: string): Promise<{ highlight: any }> => {
    const body: Record<string, string | undefined> = { userId, highlightId };
    if (mediaBase64OrDataUrl.startsWith('data:') || /^https?:\/\//i.test(mediaBase64OrDataUrl)) {
      (body as { media?: string }).media = mediaBase64OrDataUrl;
    } else {
      body.image = mediaBase64OrDataUrl;
    }
    const response = await axios.post(`${MEDIA_API_URL}/highlights`, body, { headers: getAuthHeaders(), timeout: 60_000 });
    return response.data;
  },

  addStory: async (
    mediaBase64OrDataUrl: string,
    audience: 'all' | 'closeFriends'
  ): Promise<{ story: any }> => {
    const body: Record<string, string> = { audience };
    if (mediaBase64OrDataUrl.startsWith('data:') || /^https?:\/\//i.test(mediaBase64OrDataUrl)) {
      body.media = mediaBase64OrDataUrl;
    } else {
      body.image = mediaBase64OrDataUrl;
    }
    const response = await axios.post(`${MEDIA_API_URL}/stories`, body, { headers: getAuthHeaders(), timeout: 60_000 });
    return response.data;
  },

  deleteStory: async (storyId: string): Promise<void> => {
    await axios.delete(`${API_URL}/stories/${storyId}`, { headers: getAuthHeaders() });
  },

  reorderHighlights: async (orderedIds: string[]): Promise<void> => {
    await axios.put(`${API_URL}/highlights/reorder`, { orderedIds }, { headers: getAuthHeaders() });
  },

  addHighlightFromStory: async (storyId: string, highlightId?: string): Promise<{ highlight: any }> => {
    const response = await axios.post(
      `${API_URL}/highlights/from-story`,
      { storyId, highlightId },
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  deleteHighlight: async (highlightId: string, userId: string, itemId?: string): Promise<void> => {
    await axios.delete(`${API_URL}/highlights/${highlightId}`, { data: { userId, itemId }, headers: getAuthHeaders() });
  },

  completeProfileSetup: async (
    profilePicture: string | null,
    userId: string,
    relationshipIntent?: string
  ): Promise<{ user: any }> => {
    const response = await axios.post(
      `${API_URL}/setup`,
      { profilePicture, userId, relationshipIntent },
      { headers: getAuthHeaders(), timeout: 45_000 }
    );
    return response.data;
  },

  addDisappearingPhoto: async (imageBase64: string, userId: string): Promise<{ photo: any }> => {
    const response = await axios.post(`${API_URL}/disappearing-photos`, { image: imageBase64, userId }, { headers: getAuthHeaders() });
    return response.data;
  },

  viewDisappearingPhoto: async (photoId: string, ownerId: string, viewerId: string): Promise<{ canView: boolean; imageUrl: string | null }> => {
    const response = await axios.post(`${API_URL}/disappearing-photos/view`, { photoId, ownerId, viewerId }, { headers: getAuthHeaders() });
    return response.data;
  },

  /** Update current user's profile. Uses PUT /me so the backend always updates the authenticated user. */
  updateProfile: async (updates: {
    name?: string;
    username?: string;
    phoneNumber?: string;
    age?: number;
    bio?: string;
    gender?: string;
    height?: string;
    education?: string;
    occupation?: string;
    relationshipStatus?: string;
    country?: string;
    city?: string;
    publicFigureLevel?: 'world' | 'community' | 'country' | null;
    publicFigureProof?: string | null;
    publicFigureIdImage?: string | null;
    publicFigureUniqueImage?: string | null;
    publicFigureVerified?: boolean;
    revealToUserIds?: string[];
    celebChatDisappearMode?: 'none' | 'after_read' | 'after_read_seconds';
    celebChatDisappearSeconds?: number;
    celebMessagesOnlyWhenOpened?: boolean;
    closeFriendIds?: string[];
    interests?: string[];
    smoking?: 'no' | 'sometimes' | 'yes' | null;
    drinking?: 'no' | 'sometimes' | 'yes' | null;
    hasKids?: 'no' | 'yes' | 'open' | null;
    partnershipStyle?: string | null;
    roadmapGoals?: Array<{ title: string; progress: number }>;
  }): Promise<{ user: any; celebrityVerification?: any; message?: string }> => {
    const response = await axios.put(`${API_URL}/me`, updates, { headers: getAuthHeaders() });
    return response.data;
  },
};


