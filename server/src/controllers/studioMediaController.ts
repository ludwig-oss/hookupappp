import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { runWithSystem } from '../db/context.js';
import { uploadMediaBuffer } from '../utils/storage.js';
import { sanitizeForStorage, LIMITS } from '../utils/sanitize.js';
import {
  canPublishStudio,
  createStudioMedia,
  deleteStudioMedia,
  getStudioMediaById,
  incrementStudioUsage,
  isStudioFeatureTag,
  listStudioMedia,
  studioPublisherRole,
  thumbnailForStudioMedia,
  updateStudioMedia,
  type StudioMediaType,
} from '../models/studioMedia.js';

const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
const VIDEO_MAX_BYTES = 80 * 1024 * 1024;
const STUDIO_LOCAL_MAX_BYTES = 25_000_000;

const ALLOWED_IMAGE = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

function sniffStudioMime(buf: Buffer, header: string): string {
  const declared = header.split(';')[0].trim().toLowerCase();
  if (declared === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_IMAGE.has(declared) || ALLOWED_VIDEO.has(declared)) return declared;
  if (buf.length >= 12) {
    const ftyp = buf.subarray(4, 8).toString('ascii');
    if (ftyp === 'ftyp') {
      const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
      if (brand.includes('qt')) return 'video/quicktime';
      return 'video/mp4';
    }
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm';
    if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
    if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
      return 'image/webp';
    }
  }
  return declared || 'application/octet-stream';
}

function isAllowedMediaUrl(url: string): boolean {
  const value = url.trim();
  if (/^https?:\/\//i.test(value)) return value.length <= LIMITS.HTTP_URL * 4;
  if (value.startsWith('data:image/') || value.startsWith('data:video/')) return value.length <= 40_000_000;
  return false;
}

export async function getStudioPublisherStatus(req: Request, res: Response) {
  try {
    const userId = (req as AuthRequest).userId;
    const status = await studioPublisherRole(userId);
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load Studio publisher status' });
  }
}

export async function getStudioFeed(req: Request, res: Response) {
  try {
    const userId = (req as AuthRequest).userId;
    const wantAll = String(req.query.all || '') === '1';
    const includeInactive = wantAll && (await canPublishStudio(userId));
    const items = await runWithSystem(() => listStudioMedia({ includeInactive }));
    res.json({ items });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load Studio feed' });
  }
}

export async function uploadStudioFile(req: Request, res: Response) {
  try {
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length === 0) {
      return res.status(400).json({ error: 'File is required' });
    }
    const mimeHeader = String(req.headers['x-upload-content-type'] || req.headers['content-type'] || '');
    const mime = sniffStudioMime(buf, mimeHeader);
    const isImage = ALLOWED_IMAGE.has(mime);
    const isVideo = ALLOWED_VIDEO.has(mime);
    if (!isImage && !isVideo) {
      return res.status(400).json({ error: 'Upload a JPG, PNG, WebP, MP4, WebM, or MOV file.' });
    }
    if (isImage && buf.length > IMAGE_MAX_BYTES) {
      return res.status(400).json({ error: 'Pictures must be 8 MB or smaller.' });
    }
    if (isVideo && buf.length > VIDEO_MAX_BYTES) {
      return res.status(400).json({ error: 'Videos must be 80 MB or smaller.' });
    }
    const url = await uploadMediaBuffer(buf, mime === 'image/jpg' ? 'image/jpeg' : mime, 'studio', STUDIO_LOCAL_MAX_BYTES);
    const mediaType: StudioMediaType = isVideo ? 'VIDEO' : 'IMAGE';
    res.json({
      url,
      mediaType,
      thumbnailUrl: thumbnailForStudioMedia(url, mediaType),
    });
  } catch (error) {
    console.error('Studio upload error:', error);
    const msg = error instanceof Error ? error.message : '';
    res.status(500).json({ error: msg.includes('too large') ? msg : 'Could not upload Studio media' });
  }
}

export async function publishStudioMedia(req: Request, res: Response) {
  try {
    const userId = (req as AuthRequest).userId;
    if (!userId) return res.status(401).json({ error: 'Sign in required' });
    const mediaUrl = String(req.body?.mediaUrl || '').trim();
    if (!isAllowedMediaUrl(mediaUrl)) {
      return res.status(400).json({ error: 'A valid media URL is required' });
    }
    const mediaType: StudioMediaType = req.body?.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE';
    const featureTag = isStudioFeatureTag(req.body?.featureTag) ? req.body.featureTag : 'prompt';
    const title = sanitizeForStorage(req.body?.title, LIMITS.POST_TITLE);
    const caption = sanitizeForStorage(req.body?.caption, LIMITS.BIO);
    const vibeTag = sanitizeForStorage(req.body?.vibeTag, LIMITS.TAG);
    const thumbnailRaw = typeof req.body?.thumbnailUrl === 'string' ? req.body.thumbnailUrl.trim() : '';
    const thumbnailUrl = thumbnailRaw && isAllowedMediaUrl(thumbnailRaw)
      ? thumbnailRaw
      : thumbnailForStudioMedia(mediaUrl, mediaType);
    const isActive = req.body?.publishImmediately !== false && req.body?.isActive !== false;
    const isPinned = Boolean(req.body?.isPinned);
    const item = await createStudioMedia({
      uploadedByAdminId: userId,
      mediaType,
      mediaUrl,
      thumbnailUrl,
      title,
      caption,
      featureTag,
      vibeTag,
      isPinned,
      isActive,
    });
    res.status(201).json({ item });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not publish Studio media' });
  }
}

export async function patchStudioMedia(req: Request, res: Response) {
  try {
    const id = String(req.params.id || '');
    const current = await getStudioMediaById(id);
    if (!current) return res.status(404).json({ error: 'Studio item not found' });
    const patch: Parameters<typeof updateStudioMedia>[1] = {};
    if (req.body?.title != null) patch.title = sanitizeForStorage(req.body.title, LIMITS.POST_TITLE);
    if (req.body?.caption != null) patch.caption = sanitizeForStorage(req.body.caption, LIMITS.BIO);
    if (req.body?.vibeTag != null) patch.vibeTag = sanitizeForStorage(req.body.vibeTag, LIMITS.TAG);
    if (isStudioFeatureTag(req.body?.featureTag)) patch.featureTag = req.body.featureTag;
    if (typeof req.body?.isPinned === 'boolean') patch.isPinned = req.body.isPinned;
    if (typeof req.body?.isActive === 'boolean') patch.isActive = req.body.isActive;
    const item = await updateStudioMedia(id, patch);
    res.json({ item });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not update Studio media' });
  }
}

export async function removeStudioMedia(req: Request, res: Response) {
  try {
    const id = String(req.params.id || '');
    const ok = await deleteStudioMedia(id);
    if (!ok) return res.status(404).json({ error: 'Studio item not found' });
    res.json({ ok: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not delete Studio media' });
  }
}

export async function useStudioMedia(req: Request, res: Response) {
  try {
    const id = String(req.params.id || '');
    const item = await runWithSystem(() => incrementStudioUsage(id));
    if (!item) return res.status(404).json({ error: 'Studio item not found' });
    res.json({ item });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not record Studio use' });
  }
}
