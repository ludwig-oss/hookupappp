import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { editorialQuery, hairstyleById, type AvantGardeHairstyle } from '../data/avantGardeHairstyles.js';

const CACHE_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'hair-reference-cache.json');
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const JUNK = /watermark|logo|shutterstock|gettyimages|alamy|istock|dreamstime|vector|clipart|banner|sprite|tutorial|everyday|wedding|how to|step by step/i;

export interface HairReference {
  url: string;
  title: string;
  source: string;
}

export interface ReferenceResult {
  style: AvantGardeHairstyle;
  images: HairReference[];
  configured: boolean;
  cached: boolean;
  detail: string;
}

type CacheFile = Record<string, { at: number; images: HairReference[] }>;

function googleKey(): string {
  return (process.env.GOOGLE_API_KEY || process.env.GOOGLE_CSE_KEY || '').trim();
}

function googleCx(): string {
  return (process.env.GOOGLE_CSE_ID || process.env.GOOGLE_CX || '').trim();
}

async function readCache(): Promise<CacheFile> {
  try {
    return JSON.parse(await readFile(CACHE_PATH, 'utf8')) as CacheFile;
  } catch {
    return {};
  }
}

async function writeCache(cache: CacheFile): Promise<void> {
  await mkdir(path.dirname(CACHE_PATH), { recursive: true });
  await writeFile(CACHE_PATH, JSON.stringify(cache));
}

function safeHttps(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.local') || host === 'metadata.google.internal') return false;
    if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0)/.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

async function imageAlive(url: string): Promise<boolean> {
  if (!safeHttps(url) || JUNK.test(url)) return false;
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return false;
    const type = res.headers.get('content-type') || '';
    if (type && !type.startsWith('image/')) return false;
    return true;
  } catch {
    return /\.(jpe?g|png|webp)(\?|$)/i.test(url);
  }
}

async function searchGoogle(query: string): Promise<HairReference[]> {
  const key = googleKey();
  const cx = googleCx();
  if (!key || !cx) return [];
  const endpoint = new URL('https://www.googleapis.com/customsearch/v1');
  endpoint.searchParams.set('key', key);
  endpoint.searchParams.set('cx', cx);
  endpoint.searchParams.set('q', query);
  endpoint.searchParams.set('searchType', 'image');
  endpoint.searchParams.set('imgType', 'photo');
  endpoint.searchParams.set('imgSize', 'large');
  endpoint.searchParams.set('safe', 'active');
  endpoint.searchParams.set('num', '10');
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    const text = await res.text();
    console.log('[hairstyles] Google status', res.status, text.slice(0, 180).replace(/key=[^&\s]+/gi, 'key=***'));
    return [];
  }
  const data = (await res.json()) as { items?: Array<{ link?: string; title?: string; displayLink?: string }> };
  const candidates = (data.items || [])
    .map((item) => ({
      url: String(item.link || ''),
      title: String(item.title || '').slice(0, 140),
      source: String(item.displayLink || ''),
    }))
    .filter((item) => safeHttps(item.url) && !JUNK.test(`${item.url} ${item.title}`));
  const checked: HairReference[] = [];
  for (const item of candidates) {
    if (checked.length >= 6) break;
    if (await imageAlive(item.url)) checked.push(item);
  }
  return checked;
}

export async function fetchHairReferences(id: string): Promise<ReferenceResult | null> {
  const style = hairstyleById(id);
  if (!style) return null;
  if (style.localImages?.length) {
    const images = style.localImages.map((url) => ({ url, title: style.name, source: 'priority' }));
    console.log('[hairstyles] priority', style.name, images[0]?.url || '(none)');
    return {
      style,
      images,
      configured: true,
      cached: false,
      detail: 'Priority editorial photo.',
    };
  }
  const configured = Boolean(googleKey() && googleCx());
  const cache = await readCache();
  const cacheKey = `sculptural:${style.id}`;
  const hit = cache[cacheKey];
  if (hit && Date.now() - hit.at < WEEK_MS && hit.images.length) {
    return { style, images: hit.images.slice(0, 6), configured, cached: true, detail: 'Cached reference photos.' };
  }
  const q = editorialQuery(style.searchQuery);
  console.log('[hairstyles] Google q:', q);
  if (!configured) {
    console.log('[hairstyles] top3: (none — GOOGLE_API_KEY or GOOGLE_CSE_ID is missing)');
    return {
      style,
      images: [],
      configured: false,
      cached: false,
      detail: 'Add GOOGLE_API_KEY and GOOGLE_CSE_ID in server/.env. No mainstream sample is substituted.',
    };
  }
  const images = await searchGoogle(q);
  const top3 = images.slice(0, 3).map((item) => item.url);
  console.log('[hairstyles] top3:');
  if (!top3.length) console.log('  (none)');
  top3.forEach((url, index) => console.log(`  ${index + 1}. ${url}`));
  if (images.length) {
    cache[cacheKey] = { at: Date.now(), images };
    await writeCache(cache);
  }
  return {
    style,
    images,
    configured: true,
    cached: false,
    detail: images.length
      ? `Sculptural search: “${q}”.`
      : 'Google returned no clean sculptural photos for that query.',
  };
}
