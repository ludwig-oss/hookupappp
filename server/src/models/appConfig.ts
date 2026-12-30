import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import type { AppRole } from './roles.js';

export type FlagAudience = 'all' | 'staff' | 'off';

export interface FeatureFlagState {
  enabled: boolean;
  audience: FlagAudience;
}

export interface WhatsNewBanner {
  active: boolean;
  title: string;
  description: string;
}

export interface AppConfigPayload {
  featureFlags: Record<string, FeatureFlagState>;
  minSupportedVersion: string;
  latestVersion: string;
  whatsNewBanner: WhatsNewBanner;
}

const CONFIG_ID = 'default';
const CONFIG_PATH = join(process.cwd(), 'server', 'data', 'app-config.json');

export const DEFAULT_APP_CONFIG: AppConfigPayload = {
  featureFlags: {
    enableVibeRadio: { enabled: true, audience: 'all' },
    enableMatchmakerDJ: { enabled: true, audience: 'all' },
    enableLiveMeetupWindow: { enabled: true, audience: 'all' },
    enableFeaturePulse: { enabled: true, audience: 'all' },
    enableGuideStudioPublish: { enabled: false, audience: 'staff' },
  },
  minSupportedVersion: '1.0.0',
  latestVersion: '1.0.0',
  whatsNewBanner: {
    active: false,
    title: 'New Update: You asked, we built it!',
    description: '',
  },
};

function mergeConfig(raw: Partial<AppConfigPayload> | null | undefined): AppConfigPayload {
  const flags = { ...DEFAULT_APP_CONFIG.featureFlags };
  for (const [key, value] of Object.entries(raw?.featureFlags || {})) {
    flags[key] = {
      enabled: value?.enabled !== false,
      audience: value?.audience === 'staff' || value?.audience === 'off' ? value.audience : 'all',
    };
  }
  return {
    featureFlags: flags,
    minSupportedVersion: String(raw?.minSupportedVersion || DEFAULT_APP_CONFIG.minSupportedVersion),
    latestVersion: String(raw?.latestVersion || DEFAULT_APP_CONFIG.latestVersion),
    whatsNewBanner: {
      active: Boolean(raw?.whatsNewBanner?.active),
      title: String(raw?.whatsNewBanner?.title || DEFAULT_APP_CONFIG.whatsNewBanner.title),
      description: String(raw?.whatsNewBanner?.description || ''),
    },
  };
}

export async function getAppConfig(): Promise<AppConfigPayload> {
  if (usePostgres()) {
    const res = await query('SELECT payload FROM app_config WHERE id = $1', [CONFIG_ID]);
    return mergeConfig(res.rows[0]?.payload as AppConfigPayload);
  }
  try {
    const parsed = JSON.parse(await readFile(CONFIG_PATH, 'utf8')) as AppConfigPayload;
    return mergeConfig(parsed);
  } catch {
    return mergeConfig(DEFAULT_APP_CONFIG);
  }
}

export async function saveAppConfig(next: Partial<AppConfigPayload>): Promise<AppConfigPayload> {
  const current = await getAppConfig();
  const merged = mergeConfig({
    ...current,
    ...next,
    featureFlags: { ...current.featureFlags, ...(next.featureFlags || {}) },
    whatsNewBanner: { ...current.whatsNewBanner, ...(next.whatsNewBanner || {}) },
  });
  if (usePostgres()) {
    await query(
      `INSERT INTO app_config (id, payload, updated_at) VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [CONFIG_ID, JSON.stringify(merged)]
    );
    return merged;
  }
  await writeJsonFile(CONFIG_PATH, merged);
  return merged;
}

export function flagEnabledForRole(flag: FeatureFlagState | undefined, role: AppRole): boolean {
  if (!flag || !flag.enabled || flag.audience === 'off') return false;
  if (flag.audience === 'staff') return role === 'ADMIN' || role === 'GUIDE';
  return true;
}

export function resolveFlagsForRole(config: AppConfigPayload, role: AppRole): Record<string, boolean> {
  const resolved: Record<string, boolean> = {};
  for (const [key, flag] of Object.entries(config.featureFlags)) {
    resolved[key] = flagEnabledForRole(flag, role);
  }
  return resolved;
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n) || 0);
  const pb = b.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff;
  }
  return 0;
}
