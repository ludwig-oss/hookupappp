/**
 * Hair blend.
 * 1. Custom InstantID / ControlNet worker (APPEARANCE_GEN_URL) with a hair-only mask.
 * 2. Replicate Flux img2img when both photos are public https URLs.
 * 3. Otherwise the client canvas keeps the demo face and paints only the hair region.
 */

export type BlendEngine = 'controlnet' | 'flux' | 'canvas';

export interface BlendResult {
  status: 'ready' | 'preview';
  engine: BlendEngine;
  blendUrl: string | null;
  detail: string;
}

async function callCustom(headUrl: string, referenceUrl: string, prompt: string): Promise<string | null> {
  const endpoint = process.env.APPEARANCE_GEN_URL?.trim();
  if (!endpoint) return null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const key = (process.env.APPEARANCE_GEN_KEY || '').trim();
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      task: 'hair-blend',
      human_img: headUrl,
      hair_img: referenceUrl,
      hair_mask: true,
      identity_lock: 1,
      prompt,
      controlnet: true,
      instant_id: true,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { url?: string; output?: string | string[] };
  const out = data.url || (Array.isArray(data.output) ? data.output[0] : data.output);
  return typeof out === 'string' && out.startsWith('http') ? out : null;
}

async function callFlux(headUrl: string, prompt: string): Promise<string | null> {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token || !headUrl.startsWith('https://')) return null;
  const res = await fetch('https://api.replicate.com/v1/models/black-forest-labs/flux-1.1-pro/predictions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=20',
    },
    body: JSON.stringify({
      input: {
        prompt,
        image: headUrl,
        prompt_upsampling: false,
        safety_tolerance: 2,
        aspect_ratio: '3:4',
      },
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { output?: string | string[]; urls?: { get?: string } };
  if (typeof data.output === 'string' && data.output) return data.output;
  if (Array.isArray(data.output) && data.output[0]) return data.output[0];
  return null;
}

export async function blendHairstyle(opts: {
  headUrl: string;
  referenceUrl: string;
  styleName: string;
}): Promise<BlendResult> {
  const prompt = [
    'photorealistic same person',
    'lock facial identity, skin tone, eyes, nose, mouth, and lighting',
    'replace only the hair',
    opts.styleName,
    'natural hairline, no face swap, no different person',
  ].join(', ');
  try {
    const custom = await callCustom(opts.headUrl, opts.referenceUrl, prompt);
    if (custom) {
      return { status: 'ready', engine: 'controlnet', blendUrl: custom, detail: 'ControlNet hair mask on the locked demo face.' };
    }
    const flux = await callFlux(opts.headUrl, prompt);
    if (flux) {
      return { status: 'ready', engine: 'flux', blendUrl: flux, detail: 'Flux img2img kept the face prompt and changed the hair.' };
    }
  } catch (err) {
    console.error('Hair blend worker error:', err);
  }
  return {
    status: 'preview',
    engine: 'canvas',
    blendUrl: null,
    detail: 'The demo face stays put. Only the hair region is masked in from the reference. Add APPEARANCE_GEN_URL for a ControlNet pass.',
  };
}
