import axios from 'axios';
import { API_BASE } from './config';

const API_URL = API_BASE + '/api/recap';

export type RecapPeriodType = 'monthly' | 'year';

export interface RecapPersona {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
}

export interface RecapStats {
  periodType: RecapPeriodType;
  periodKey: string;
  label: string;
  generatedAt: string;
  profiles: {
    viewed: number;
    totalSwipes: number;
    rightSwipes: number;
    leftSwipes: number;
    selectivityPercent: number;
  };
  matches: {
    total: number;
    matchRatePercent: number;
  };
  messaging: {
    sent: number;
    received: number;
    uniqueUsers: number;
    longestThreadCount: number;
    medianReplyMinutes: number | null;
  };
  peak: {
    dayOfWeek: string;
    dayIndex: number;
    hour: number;
    timeLabel: string;
    vibeLabel: string;
  };
  proximity: {
    available: boolean;
    crossedPaths: number;
    nearestMatchMeters: number | null;
    eventsJoined: number;
  };
  persona: RecapPersona;
  share: {
    headline: string;
    lines: string[];
  };
}

export interface RecapStatus {
  now: string;
  featured: { periodType: RecapPeriodType; periodKey: string; label: string } | null;
  monthly: { unlocked: boolean; periodKey: string; label: string };
  year: { unlocked: boolean; periodKey: string; label: string };
}

export interface RecapRecapResponse {
  cached: boolean;
  periodType: RecapPeriodType;
  periodKey: string;
  label: string;
  stats: RecapStats;
}

export const recapAPI = {
  status: async (): Promise<RecapStatus> => {
    const { data } = await axios.get(`${API_URL}/status`);
    return data;
  },
  recap: async (period?: RecapPeriodType, preview = false): Promise<RecapRecapResponse> => {
    const { data } = await axios.get(API_URL, {
      params: {
        ...(period ? { period } : {}),
        ...(preview ? { preview: '1' } : {}),
      },
    });
    return data;
  },
};
