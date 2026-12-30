import { readFile } from 'fs/promises';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAppConfig, flagEnabledForRole } from './appConfig.js';
import { resolveRole, type AppRole } from './roles.js';

export type StudioMediaType = 'IMAGE' | 'VIDEO';
export type StudioFeatureTag = 'prompt' | 'challenge' | 'profile' | 'conversation';

export interface StudioMedia {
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

const STORE_PATH = join(process.cwd(), 'server', 'data', 'studio-media.json');

const FEATURE_TAGS: StudioFeatureTag[] = ['prompt', 'challenge', 'profile', 'conversation'];

export function isStudioFeatureTag(value: unknown): value is StudioFeatureTag {
  return typeof value === 'string' && FEATURE_TAGS.includes(value as StudioFeatureTag);
}

export async function canPublishStudio(userId: string | undefined): Promise<boolean> {
  if (!userId) return false;
  const role = await resolveRole(userId);
  if (role === 'ADMIN') return true;
  if (role !== 'GUIDE') return false;
  const config = await getAppConfig();
  return flagEnabledForRole(config.featureFlags.enableGuideStudioPublish, role);
}

export async function studioPublisherRole(userId: string | undefined): Promise<{
  role: AppRole;
  canPublish: boolean;
}> {
  const role = await resolveRole(userId);
  return { role, canPublish: await canPublishStudio(userId) };
}

function asIso(value: Date | string | null | undefined): string {
  if (!value) return new Date().toISOString();
  return new Date(value).toISOString();
}

function rowToMedia(row: Record<string, unknown>): StudioMedia {
  const mediaType = row.media_type === 'VIDEO' || row.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE';
  const featureRaw = String(row.feature_tag ?? row.featureTag ?? 'prompt');
  return {
    id: String(row.id),
    uploadedByAdminId: String(row.uploaded_by_admin_id ?? row.uploadedByAdminId ?? ''),
    mediaType,
    mediaUrl: String(row.media_url ?? row.mediaUrl ?? ''),
    thumbnailUrl: (row.thumbnail_url ?? row.thumbnailUrl) ? String(row.thumbnail_url ?? row.thumbnailUrl) : null,
    title: String(row.title ?? ''),
    caption: String(row.caption ?? ''),
    featureTag: isStudioFeatureTag(featureRaw) ? featureRaw : 'prompt',
    vibeTag: String(row.vibe_tag ?? row.vibeTag ?? ''),
    isPinned: Boolean(row.is_pinned ?? row.isPinned),
    isActive: row.is_active === undefined && row.isActive === undefined ? true : Boolean(row.is_active ?? row.isActive),
    usageCount: Number(row.usage_count ?? row.usageCount ?? 0),
    createdAt: asIso((row.created_at ?? row.createdAt) as Date | string),
  };
}

async function readJson(): Promise<StudioMedia[]> {
  try {
    const parsed = JSON.parse(await readFile(STORE_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed.map((row) => rowToMedia(row as Record<string, unknown>)) : [];
  } catch {
    return [];
  }
}

async function writeJson(rows: StudioMedia[]): Promise<void> {
  await writeJsonFile(STORE_PATH, rows);
}

function sortFeed(rows: StudioMedia[]): StudioMedia[] {
  return [...rows].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export async function listStudioMedia(opts: { includeInactive?: boolean } = {}): Promise<StudioMedia[]> {
  if (usePostgres()) {
    const sql = opts.includeInactive
      ? `SELECT * FROM studio_media ORDER BY is_pinned DESC, created_at DESC`
      : `SELECT * FROM studio_media WHERE is_active = TRUE ORDER BY is_pinned DESC, created_at DESC`;
    const res = await query(sql);
    return res.rows.map((row) => rowToMedia(row as Record<string, unknown>));
  }
  const rows = await readJson();
  const filtered = opts.includeInactive ? rows : rows.filter((row) => row.isActive);
  return sortFeed(filtered);
}

export async function getStudioMediaById(id: string): Promise<StudioMedia | null> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM studio_media WHERE id = $1', [id]);
    return res.rows[0] ? rowToMedia(res.rows[0] as Record<string, unknown>) : null;
  }
  const rows = await readJson();
  return rows.find((row) => row.id === id) || null;
}

export async function createStudioMedia(input: {
  uploadedByAdminId: string;
  mediaType: StudioMediaType;
  mediaUrl: string;
  thumbnailUrl?: string | null;
  title: string;
  caption: string;
  featureTag: StudioFeatureTag;
  vibeTag: string;
  isPinned: boolean;
  isActive: boolean;
}): Promise<StudioMedia> {
  const row: StudioMedia = {
    id: uuidv4(),
    uploadedByAdminId: input.uploadedByAdminId,
    mediaType: input.mediaType,
    mediaUrl: input.mediaUrl,
    thumbnailUrl: input.thumbnailUrl || null,
    title: input.title,
    caption: input.caption,
    featureTag: input.featureTag,
    vibeTag: input.vibeTag,
    isPinned: input.isPinned,
    isActive: input.isActive,
    usageCount: 0,
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO studio_media (
        id, uploaded_by_admin_id, media_type, media_url, thumbnail_url,
        title, caption, feature_tag, vibe_tag, is_pinned, is_active, usage_count, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,NOW())`,
      [
        row.id,
        row.uploadedByAdminId,
        row.mediaType,
        row.mediaUrl,
        row.thumbnailUrl,
        row.title,
        row.caption,
        row.featureTag,
        row.vibeTag,
        row.isPinned,
        row.isActive,
      ]
    );
    return (await getStudioMediaById(row.id)) || row;
  }
  const rows = await readJson();
  rows.push(row);
  await writeJson(rows);
  return row;
}

export async function updateStudioMedia(
  id: string,
  patch: Partial<Pick<StudioMedia, 'title' | 'caption' | 'featureTag' | 'vibeTag' | 'isPinned' | 'isActive' | 'thumbnailUrl'>>
): Promise<StudioMedia | null> {
  const current = await getStudioMediaById(id);
  if (!current) return null;
  const next: StudioMedia = {
    ...current,
    title: patch.title ?? current.title,
    caption: patch.caption ?? current.caption,
    featureTag: patch.featureTag ?? current.featureTag,
    vibeTag: patch.vibeTag ?? current.vibeTag,
    isPinned: patch.isPinned ?? current.isPinned,
    isActive: patch.isActive ?? current.isActive,
    thumbnailUrl: patch.thumbnailUrl === undefined ? current.thumbnailUrl : patch.thumbnailUrl,
  };
  if (usePostgres()) {
    await query(
      `UPDATE studio_media SET
        title = $2, caption = $3, feature_tag = $4, vibe_tag = $5,
        is_pinned = $6, is_active = $7, thumbnail_url = $8
       WHERE id = $1`,
      [id, next.title, next.caption, next.featureTag, next.vibeTag, next.isPinned, next.isActive, next.thumbnailUrl]
    );
    return getStudioMediaById(id);
  }
  const rows = (await readJson()).map((row) => (row.id === id ? next : row));
  await writeJson(rows);
  return next;
}

export async function deleteStudioMedia(id: string): Promise<boolean> {
  if (usePostgres()) {
    const res = await query('DELETE FROM studio_media WHERE id = $1', [id]);
    return (res.rowCount || 0) > 0;
  }
  const rows = await readJson();
  const next = rows.filter((row) => row.id !== id);
  if (next.length === rows.length) return false;
  await writeJson(next);
  return true;
}

export async function incrementStudioUsage(id: string): Promise<StudioMedia | null> {
  const current = await getStudioMediaById(id);
  if (!current || !current.isActive) return null;
  if (usePostgres()) {
    await query('UPDATE studio_media SET usage_count = usage_count + 1 WHERE id = $1 AND is_active = TRUE', [id]);
    return getStudioMediaById(id);
  }
  const next = { ...current, usageCount: current.usageCount + 1 };
  const rows = (await readJson()).map((row) => (row.id === id ? next : row));
  await writeJson(rows);
  return next;
}

export function thumbnailForStudioMedia(mediaUrl: string, mediaType: StudioMediaType): string | null {
  if (mediaType === 'IMAGE') return mediaUrl;
  if (mediaUrl.includes('/video/upload/')) {
    return mediaUrl
      .replace('/video/upload/', '/video/upload/so_0,w_480/')
      .replace(/\.(mp4|webm|mov|m4v)(\?|#|$)/i, '.jpg$2');
  }
  return null;
}
