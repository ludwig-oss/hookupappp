import axios from 'axios';
import { API_BASE } from './config';

const API_URL = API_BASE + '/api/connections';

export type BuzzStatus = 'pending' | 'accepted' | 'rejected' | 'talk_later';

export interface Buzz {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: BuzzStatus;
  createdAt: string;
  respondedAt?: string | null;
  location?: {
    lat: number;
    lon: number;
    venue?: string;
    venueType?: string;
  };
  fromUserProfilePicture?: string | null;
  fromUserName?: string | null;
  fromUsername?: string | null;
  /** When this is a sent buzz with status rejected, server may include an uplifting message for the sender */
  comfortingMessageForSender?: string;
}

export interface NearbyUser {
  id: string;
  name: string;
  username?: string;
  profilePicture: string | null;
  isOnline: boolean;
  isVerified?: boolean;
  relationshipIntentLabel?: string | null;
  voicePrompt?: { url: string; durationSec: number; promptText: string } | null;
}

export interface VenueCount {
  venue: string;
  venueType: string;
  location: { lat: number; lon: number };
  count: number;
  users: Array<{
    id: string;
    profilePicture: string | null;
    name: string;
  }>;
}

/** GPS watch + Connections poll used to POST /location dozens of times a minute. Cap it. */
let lastLocationPingAt = 0;
let lastLocationPingKey = '';

function locationPingKey(data: {
  lat: number;
  lon: number;
  connectionsVisible?: boolean;
  city?: string;
  country?: string;
}): string {
  return `${data.lat.toFixed(4)},${data.lon.toFixed(4)},${data.connectionsVisible !== false ? 1 : 0},${data.city || ''},${data.country || ''}`;
}

function shouldSkipLocationPing(data: {
  lat: number;
  lon: number;
  connectionsVisible?: boolean;
  city?: string;
  country?: string;
}): boolean {
  const now = Date.now();
  const key = locationPingKey(data);
  if (key === lastLocationPingKey && now - lastLocationPingAt < 20_000) return true;
  return false;
}

function rememberLocationPing(data: {
  lat: number;
  lon: number;
  connectionsVisible?: boolean;
  city?: string;
  country?: string;
}): void {
  lastLocationPingAt = Date.now();
  lastLocationPingKey = locationPingKey(data);
}

export const connectionsAPI = {
  sendBuzz: async (data: {
    toUserId: string;
    location?: { lat: number; lon: number; venue?: string; venueType?: string };
    userId: string;
  }): Promise<{ message: string; buzz: Buzz; openChat?: boolean; chatUserId?: string }> => {
    const response = await axios.post(`${API_URL}/buzz`, data);
    return response.data;
  },

  getMyBuzzes: async (userId: string): Promise<{ received: Buzz[]; sent: Buzz[] }> => {
    const response = await axios.get(`${API_URL}/buzzes`, { params: { userId } });
    return response.data;
  },

  respondBuzz: async (data: {
    buzzId: string;
    response: 'accepted' | 'rejected' | 'talk_later';
  }): Promise<{ buzz: Buzz; comfortingMessage?: string; openChat?: boolean; chatUserId?: string }> => {
    const res = await axios.post(`${API_URL}/buzz/respond`, data);
    return res.data;
  },

  updateLocation: async (data: {
    lat: number;
    lon: number;
    accuracy?: number;
    venue?: string;
    venueType?: string;
    userId: string;
    connectionsVisible?: boolean;
    city?: string;
    country?: string;
  }): Promise<{ message: string }> => {
    if (shouldSkipLocationPing(data)) {
      return { message: 'ok' };
    }
    const response = await axios.post(`${API_URL}/location`, data);
    rememberLocationPing(data);
    return response.data;
  },

  locateByIp: async (): Promise<{
    lat: number | null;
    lon: number | null;
    accuracy?: number;
    city?: string;
    country?: string;
    countryCode?: string;
  }> => {
    const response = await axios.get(`${API_URL}/ip-place`, { timeout: 12_000 });
    return response.data;
  },

  getPrefs: async (): Promise<{ connectionsVisible: boolean }> => {
    const response = await axios.get(`${API_URL}/prefs`);
    return response.data;
  },

  setVisibility: async (connectionsVisible: boolean): Promise<{ connectionsVisible: boolean }> => {
    const response = await axios.patch(`${API_URL}/visibility`, { connectionsVisible });
    return response.data;
  },

  getNearby: async (data: {
    lat: number;
    lon: number;
    radius?: number;
    accuracy?: number;
    userId: string;
  }): Promise<{ users: NearbyUser[] }> => {
    const response = await axios.get(`${API_URL}/nearby`, { params: data });
    return response.data;
  },

  getVenues: async (data: {
    lat: number;
    lon: number;
    radius?: number;
    userId: string;
  }): Promise<{ venues: VenueCount[] }> => {
    const response = await axios.get(`${API_URL}/venues`, { params: { ...data, radius: data.radius ?? 1000 } });
    return response.data;
  },

  getComfortingMessage: async (): Promise<{ message: string }> => {
    const response = await axios.get(`${API_URL}/comforting-message`);
    return response.data;
  },

  reverseGeocode: async (lat: number, lon: number): Promise<{ city: string; country: string; countryCode?: string; displayName: string }> => {
    const response = await axios.get(`${API_URL}/reverse-geocode`, { params: { lat, lon } });
    return response.data;
  },

  getMyLocation: async (): Promise<{
    lat: number | null;
    lon: number | null;
    accuracy?: number | null;
    city?: string;
    country?: string;
  }> => {
    const response = await axios.get(`${API_URL}/location`);
    return response.data;
  },

  forwardGeocode: async (q: string): Promise<{ lat: number | null; lon: number | null; displayName?: string | null }> => {
    const response = await axios.get(`${API_URL}/geocode`, { params: { q } });
    return response.data;
  },

  /** Search real places; type "none" = any place/shop by name (live OSM map). */
  searchPlaces: async (params: { q: string; type?: string }): Promise<{
    places: Array<{
      venue: string;
      venueType: string;
      location: { lat: number; lon: number };
      count: number;
      preferenceHits?: number;
    }>;
    locationName?: string;
    mostConcentrated?: {
      venue: string;
      venueType: string;
      location: { lat: number; lon: number };
      count: number;
      preferenceHits?: number;
    } | null;
    message?: string;
    liveMap?: boolean;
  }> => {
    const type = !params.type || params.type === 'none' || params.type === 'any' ? 'none' : params.type;
    const response = await axios.get(`${API_URL}/search-places`, {
      params: { q: params.q.trim(), type },
      timeout: 90_000,
    });
    return response.data;
  },
};
