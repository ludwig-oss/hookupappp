import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { AVANT_GARDE_HAIRSTYLES, hairstyleById } from '../data/avantGardeHairstyles.js';
import { fetchHairReferences } from '../services/hairReferences.js';
import { blendHairstyle } from '../services/hairBlend.js';
import { findLocalStylists, STYLIST_VETTING_WARNING } from '../services/localStylists.js';

const router = express.Router();
// Each priority style is one photo, blended onto the demo face.
router.use(authenticateToken);

router.get('/', (req, res) => {
  const category = String(req.query.category || '');
  const gender = String(req.query.gender || '');
  const fits = (item: (typeof AVANT_GARDE_HAIRSTYLES)[number], respectCategory: boolean) => {
    if (respectCategory && category && category !== 'All' && item.category !== category) return false;
    if (gender === 'Women' || gender === 'Men') return item.gender === gender || item.gender === 'Unisex';
    if (gender && gender !== 'All') return item.gender === gender;
    return true;
  };
  const priority = AVANT_GARDE_HAIRSTYLES.filter((item) => item.priority && fits(item, false));
  const rest = AVANT_GARDE_HAIRSTYLES.filter((item) => !item.priority && fits(item, true));
  res.json({ count: AVANT_GARDE_HAIRSTYLES.length, items: [...priority, ...rest] });
});

router.post('/fetch-references', async (req, res) => {
  const id = String(req.body?.id || '');
  const result = await fetchHairReferences(id);
  if (!result) return res.status(404).json({ error: 'Unknown hairstyle.' });
  res.json(result);
});

router.post('/blend', async (req, res) => {
  const headUrl = String(req.body?.headUrl || '');
  const referenceUrl = String(req.body?.referenceUrl || '');
  const styleId = String(req.body?.styleId || '');
  const style = hairstyleById(styleId);
  if (!headUrl || !referenceUrl || !style) {
    return res.status(400).json({ error: 'Pick a demo face, a hairstyle, and a reference photo.' });
  }
  const result = await blendHairstyle({ headUrl, referenceUrl, styleName: style.name });
  res.json({ ...result, styleId: style.id });
});

router.get('/stylists', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const technique = String(req.query.technique || 'hairstylist');
  const result = await findLocalStylists(lat, lng, technique);
  res.json({ ...result, warning: STYLIST_VETTING_WARNING });
});

router.get('/image', async (req, res) => {
  const raw = String(req.query.url || '');
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return res.status(400).end();
  }
  if (target.protocol !== 'https:') return res.status(400).end();
  const host = target.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || /^(127\.|10\.|192\.168\.|0\.0\.0\.0)/.test(host)) {
    return res.status(400).end();
  }
  try {
    const upstream = await fetch(target, {
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/*' },
    });
    if (!upstream.ok) return res.status(502).end();
    const type = upstream.headers.get('content-type') || 'image/jpeg';
    if (!type.startsWith('image/')) return res.status(502).end();
    const bytes = Buffer.from(await upstream.arrayBuffer());
    if (bytes.length < 32 || bytes.length > 8_000_000) return res.status(502).end();
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.send(bytes);
  } catch {
    res.status(502).end();
  }
});

export default router;
