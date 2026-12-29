/**
 * Vercel Node serverless: proxy /api/* → BACKEND_URL.
 * Fixes: (1) POST body not always on req.body, (2) path as /auth/... vs /api/auth/...
 */
const DEFAULT_BACKEND = 'https://hookupappp.onrender.com';

function getBackendBase() {
  const raw =
    process.env.BACKEND_URL ||
    process.env.VITE_API_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    DEFAULT_BACKEND;
  return raw.replace(/\/+$/, '');
}

function extractApiPath(req) {
  const pathParam = req.query?.path;
  if (pathParam !== undefined && pathParam !== null && String(pathParam).length > 0) {
    if (Array.isArray(pathParam)) {
      return pathParam.map((s) => decodeURIComponent(String(s))).join('/');
    }
    return decodeURIComponent(String(pathParam));
  }
  let pathOnly = (req.url || '').split('?')[0] || '';
  if (!pathOnly.startsWith('/')) pathOnly = '/' + pathOnly;
  if (pathOnly.startsWith('/api/')) {
    return decodeURIComponent(pathOnly.slice('/api/'.length));
  }
  // Vercel may invoke with path already relative to /api
  if (pathOnly.length > 1) {
    const rest = pathOnly.startsWith('/') ? pathOnly.slice(1) : pathOnly;
    if (rest && !rest.startsWith('_')) return decodeURIComponent(rest);
  }
  return '';
}

function buildTargetUrl(req, apiPath) {
  const base = getBackendBase();
  const u = new URL(req.url || '/', 'http://localhost');
  const forwardQs = u.searchParams.toString();
  return `${base}/api/${apiPath}${forwardQs ? `?${forwardQs}` : ''}`;
}

/** BACKEND_URL pointing at this Vercel site causes 508 INFINITE_LOOP_DETECTED on /api/auth/login. */
function isSelfProxy(req, base) {
  try {
    const baseUrl = new URL(base.startsWith('http') ? base : `https://${base}`);
    const fwdHost = req.headers['x-forwarded-host'] || req.headers.host;
    const reqHost = String(Array.isArray(fwdHost) ? fwdHost[0] : fwdHost || '')
      .split(',')[0]
      .trim()
      .toLowerCase()
      .replace(/:\d+$/, '');
    const baseHost = baseUrl.hostname.toLowerCase();
    if (reqHost && baseHost && reqHost === baseHost) return true;
  } catch {
    /* ignore */
  }
  return false;
}

const HOP_BY_HOP = new Set([
  'connection',
  'content-length',
  'host',
  'keep-alive',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

async function bodyForUpstream(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return { body: req.body, contentType: null };
    if (typeof req.body === 'string') return { body: Buffer.from(req.body, 'utf8'), contentType: null };
    if (typeof req.body === 'object') {
      return {
        body: Buffer.from(JSON.stringify(req.body), 'utf8'),
        contentType: 'application/json',
      };
    }
  }
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return { body: undefined, contentType: null };

  const chunks = [];
  try {
    for await (const chunk of req) {
      chunks.push(chunk);
    }
  } catch {
    return { body: undefined, contentType: null };
  }
  if (!chunks.length) return { body: undefined, contentType: null };
  return { body: Buffer.concat(chunks), contentType: null };
}

module.exports = async function handler(req, res) {
  const base = getBackendBase();
  if (!base) {
    res.status(503).setHeader('Content-Type', 'application/json');
    res.send(
      JSON.stringify({
        error:
          'API proxy: set BACKEND_URL in Vercel (your Render URL, no trailing slash). Or set VITE_API_URL on Vercel and FRONTEND_URL on Render for direct API + CORS.',
      })
    );
    return;
  }

  if (isSelfProxy(req, base)) {
    res.status(503).setHeader('Content-Type', 'application/json');
    res.send(
      JSON.stringify({
        error:
          'BACKEND_URL must be your Render API (e.g. https://hookupappp.onrender.com), not this Vercel site URL.',
      })
    );
    return;
  }

  const apiPath = extractApiPath(req);
  if (!apiPath) {
    res.status(400).setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify({ error: 'Bad API path' }));
    return;
  }

  const target = buildTargetUrl(req, apiPath);
  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers || {})) {
    if (value == null) continue;
    const lower = key.toLowerCase();
    if (HOP_BY_HOP.has(lower)) continue;
    const v = Array.isArray(value) ? value.join(',') : value;
    headers.set(key, v);
  }

  const method = (req.method || 'GET').toUpperCase();
  const { body: rawBody, contentType: inferredCt } = await bodyForUpstream(req);
  let body;
  if (method !== 'GET' && method !== 'HEAD') {
    body = rawBody && rawBody.length ? rawBody : undefined;
    if (body && inferredCt && !headers.has('content-type')) {
      headers.set('content-type', inferredCt);
    }
  }

  const fetchOpts = { method, headers, body, redirect: 'manual' };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  try {
    let upstream = await fetch(target, fetchOpts);
    // Cold start: one short retry. A long pause here is what made Sign up feel stuck.
    if ((upstream.status === 502 || upstream.status === 503 || upstream.status === 504) && method !== 'OPTIONS') {
      await sleep(400);
      upstream = await fetch(target, fetchOpts);
    }
    if (upstream.status === 508) {
      res.status(503).setHeader('Content-Type', 'application/json');
      res.send(
        JSON.stringify({
          error:
            'Infinite loop detected by host. Set BACKEND_URL on Vercel to your Render API URL (not this app URL).',
        })
      );
      return;
    }
    const ct = upstream.headers.get('content-type') || '';
    if (/text\/event-stream/i.test(ct) && upstream.body) {
      res.status(upstream.status);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      const reader = upstream.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
      return;
    }
    const body = Buffer.from(await upstream.arrayBuffer());
    const sniff = body.slice(0, 500).toString('utf8');
    const redirectStatus = upstream.status >= 300 && upstream.status < 400;
    const hostSplash = !redirectStatus && (/text\/html/i.test(ct) || /<html|onrender\.com/i.test(sniff));
    if (hostSplash) {
      res.status(503).setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.send(JSON.stringify({ error: 'Server is waking up. Wait a few seconds and try again.' }));
      return;
    }
    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower === 'content-encoding' || lower === 'transfer-encoding') return;
      try {
        res.setHeader(key, value);
      } catch {
        /* ignore */
      }
    });
    res.send(body);
  } catch (e) {
    console.error('[api proxy]', target, e);
    res.status(502).setHeader('Content-Type', 'application/json');
    res.send(
      JSON.stringify({
        error: 'Server is waking up. Wait a few seconds and try again.',
      })
    );
  }
};
