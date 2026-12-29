import { useEffect, useState } from 'react';
import { pulseAPI, type AppConfigResponse } from '../api/pulse';

let cached: AppConfigResponse | null = null;
let pending: Promise<AppConfigResponse> | null = null;

export async function loadAppConfig(force = false): Promise<AppConfigResponse> {
  if (!force && cached) return cached;
  if (!force && pending) return pending;
  pending = pulseAPI.config().then((config) => {
    cached = config;
    pending = null;
    return config;
  }).catch((error) => {
    pending = null;
    throw error;
  });
  return pending;
}

export function useFeatureFlag(flagName: string): boolean {
  const [enabled, setEnabled] = useState(cached?.featureFlags?.[flagName] !== false);
  useEffect(() => {
    let cancelled = false;
    loadAppConfig()
      .then((config) => {
        if (!cancelled) setEnabled(config.featureFlags?.[flagName] !== false);
      })
      .catch(() => {
        if (!cancelled) setEnabled(true);
      });
    return () => {
      cancelled = true;
    };
  }, [flagName]);
  return enabled;
}

export function useAppConfig(): AppConfigResponse | null {
  const [config, setConfig] = useState<AppConfigResponse | null>(cached);
  useEffect(() => {
    let cancelled = false;
    loadAppConfig()
      .then((next) => {
        if (!cancelled) setConfig(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return config;
}
