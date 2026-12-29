import axios from 'axios';
import { API_BASE } from './config';

const API_URL = API_BASE + '/api/wrapped';

export type WrappedPeriodType = 'monthly' | 'year';

export interface WrappedPersona {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
}

export interface WrappedStats {
  periodType: WrappedPeriodType;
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
  persona: WrappedPersona;
  share: {
    headline: string;
    lines: string[];
  };
}

export interface WrappedStatus {
  now: string;
  featured: { periodType: WrappedPeriodType; periodKey: string; label: string } | null;
  monthly: { unlocked: boolean; periodKey: string; label: string };
  year: { unlocked: boolean; periodKey: string; label: string };
}

export interface WrappedRecapResponse {
  cached: boolean;
  periodType: WrappedPeriodType;
  periodKey: string;
  label: string;
  stats: WrappedStats;
}

export const wrappedAPI = {
  status: async (): Promise<WrappedStatus> => {
    const { data } = await axios.get(`${API_URL}/status`);
    return data;
  },
  recap: async (period?: WrappedPeriodType, preview = false): Promise<WrappedRecapResponse> => {
    const { data } = await axios.get(API_URL, {
      params: {
        ...(period ? { period } : {}),
        ...(preview ? { preview: '1' } : {}),
      },
    });
    return data;
  },
};
