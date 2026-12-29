import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import {
  compareVersions,
  getAppConfig,
  resolveFlagsForRole,
  saveAppConfig,
  type AppConfigPayload,
} from '../models/appConfig.js';
import { resolveRole } from '../models/roles.js';

export async function getPublicConfig(req: Request, res: Response) {
  try {
    const userId = String((req as AuthRequest).userId || '');
    const role = userId ? await resolveRole(userId) : 'USER';
    const config = await getAppConfig();
    const clientVersion = String(req.query.version || '1.0.0');
    res.json({
      featureFlags: resolveFlagsForRole(config, role),
      rawFlags: role === 'ADMIN' ? config.featureFlags : undefined,
      minSupportedVersion: config.minSupportedVersion,
      latestVersion: config.latestVersion,
      whatsNewBanner: config.whatsNewBanner,
      updateAvailable: compareVersions(clientVersion, config.latestVersion) < 0,
      updateRequired: compareVersions(clientVersion, config.minSupportedVersion) < 0,
      role,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load app config' });
  }
}

export async function putAdminConfig(req: Request, res: Response) {
  try {
    const body = (req.body || {}) as Partial<AppConfigPayload>;
    const saved = await saveAppConfig(body);
    res.json(saved);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save app config' });
  }
}
