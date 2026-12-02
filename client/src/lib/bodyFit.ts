import axios from 'axios';
import { API_BASE } from '../api/config';

export type BodyBuild = 'male' | 'female';

export type BodyFitPieces = {
  topUrl?: string | null;
  bottomUrl?: string | null;
  shoeUrl?: string | null;
  dressUrl?: string | null;
  accessoryUrl?: string | null;
  faceUrl?: string | null;
  topTitle?: string | null;
  bottomTitle?: string | null;
  shoeTitle?: string | null;
  dressTitle?: string | null;
  accessoryTitle?: string | null;
};

const W = 640;
const H = 960;

type Box = { x: number; y: number; w: number; h: number; align: 'top' | 'center' | 'bottom' };
type Cut = HTMLCanvasElement;

export function bodyBuildFor(audience: 'men' | 'women' | null | undefined): BodyBuild {
  return audience === 'women' ? 'female' : 'male';
}

function stale(canvas: HTMLCanvasElement, token: object, signal?: AbortSignal) {
  return Boolean(signal?.aborted) || (canvas as HTMLCanvasElement & { __fitToken?: object }).__fitToken !== token;
}

function skin(build: BodyBuild) {
  return build === 'female' ? '#e7c4ab' : '#d4b294';
}

function skinDeep(build: BodyBuild) {
  return build === 'female' ? '#c89278' : '#b48b6e';
}

function addCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const a1 = Math.atan2(ny, nx);
  ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
  ctx.arc(x2, y2, r2, a1, a1 + Math.PI, false);
  ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
  ctx.arc(x1, y1, r1, a1 + Math.PI, a1 + Math.PI * 2, false);
  ctx.closePath();
}

function addShirt(ctx: CanvasRenderingContext2D, build: BodyBuild) {
  if (build === 'male') {
    ctx.moveTo(306, 160);
    ctx.bezierCurveTo(268, 164, 236, 184, 220, 222);
    ctx.bezierCurveTo(212, 258, 216, 310, 222, 352);
    ctx.bezierCurveTo(230, 400, 232, 440, 230, 470);
    ctx.lineTo(410, 470);
    ctx.bezierCurveTo(408, 440, 410, 400, 418, 352);
    ctx.bezierCurveTo(424, 310, 428, 258, 420, 222);
    ctx.bezierCurveTo(404, 184, 372, 164, 334, 160);
    ctx.closePath();
    return;
  }
  ctx.moveTo(310, 158);
  ctx.bezierCurveTo(280, 162, 256, 178, 248, 214);
  ctx.bezierCurveTo(242, 248, 240, 290, 246, 326);
  ctx.bezierCurveTo(254, 362, 262, 390, 266, 418);
  ctx.lineTo(374, 418);
  ctx.bezierCurveTo(378, 390, 386, 362, 394, 326);
  ctx.bezierCurveTo(400, 290, 398, 248, 392, 214);
  ctx.bezierCurveTo(384, 178, 360, 162, 330, 158);
  ctx.closePath();
}

function addPants(ctx: CanvasRenderingContext2D, build: BodyBuild) {
  if (build === 'male') {
    ctx.moveTo(228, 448);
    ctx.bezierCurveTo(220, 490, 214, 530, 218, 568);
    ctx.lineTo(246, 740);
    ctx.lineTo(258, 868);
    ctx.lineTo(298, 868);
    ctx.lineTo(310, 600);
    ctx.lineTo(330, 600);
    ctx.lineTo(342, 868);
    ctx.lineTo(382, 868);
    ctx.lineTo(394, 740);
    ctx.lineTo(422, 568);
    ctx.bezierCurveTo(426, 530, 420, 490, 412, 448);
    ctx.closePath();
    return;
  }
  ctx.moveTo(266, 400);
  ctx.bezierCurveTo(250, 452, 222, 512, 216, 562);
  ctx.lineTo(236, 732);
  ctx.lineTo(250, 868);
  ctx.lineTo(294, 868);
  ctx.lineTo(308, 592);
  ctx.lineTo(332, 592);
  ctx.lineTo(346, 868);
  ctx.lineTo(390, 868);
  ctx.lineTo(404, 732);
  ctx.lineTo(424, 562);
  ctx.bezierCurveTo(418, 512, 390, 452, 374, 400);
  ctx.closePath();
}

function shirtBox(build: BodyBuild): Box {
  return build === 'male'
    ? { x: 208, y: 158, w: 224, h: 322, align: 'top' }
    : { x: 236, y: 156, w: 168, h: 272, align: 'top' };
}

function pantsBox(build: BodyBuild): Box {
  return build === 'male'
    ? { x: 208, y: 436, w: 224, h: 442, align: 'top' }
    : { x: 204, y: 392, w: 232, h: 486, align: 'top' };
}

function shoeBox(build: BodyBuild): Box {
  return build === 'male'
    ? { x: 198, y: 808, w: 244, h: 112, align: 'bottom' }
    : { x: 188, y: 808, w: 264, h: 112, align: 'bottom' };
}

function dressBox(build: BodyBuild): Box {
  return build === 'male'
    ? { x: 208, y: 156, w: 224, h: 720, align: 'top' }
    : { x: 204, y: 150, w: 232, h: 730, align: 'top' };
}

function drawBackdrop(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#3a2c24');
  sky.addColorStop(0.55, '#1c1410');
  sky.addColorStop(1, '#100c0a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.ellipse(320, 918, 168, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFigure(ctx: CanvasRenderingContext2D, build: BodyBuild) {
  const fill = ctx.createLinearGradient(220, 140, 440, 860);
  fill.addColorStop(0, skin(build));
  fill.addColorStop(1, skinDeep(build));
  ctx.fillStyle = fill;
  ctx.beginPath();
  addShirt(ctx, build);
  ctx.fill();
  ctx.beginPath();
  addPants(ctx, build);
  ctx.fill();
  const neck = build === 'female' ? [320, 122, 13, 320, 166, 16] : [320, 124, 16, 320, 170, 20];
  ctx.beginPath();
  addCapsule(ctx, neck[0], neck[1], neck[2], neck[3], neck[4], neck[5]);
  ctx.fill();
}

function drawHead(ctx: CanvasRenderingContext2D, build: BodyBuild, face: Cut | null) {
  const cx = 320;
  const cy = build === 'female' ? 74 : 76;
  const rx = build === 'female' ? 44 : 48;
  const ry = build === 'female' ? 52 : 58;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = skin(build);
  ctx.fill();
  if (face && face.width > 0 && face.height > 0) {
    ctx.clip();
    const scale = Math.max((rx * 1.85) / face.width, (ry * 2.15) / face.height);
    const dw = face.width * scale;
    const dh = face.height * scale;
    ctx.drawImage(face, cx - dw / 2, cy - dh * 0.38, dw, dh);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(80, 48, 32, 0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function place(box: Box, iw: number, ih: number, mode: 'contain' | 'cover') {
  const ir = iw / Math.max(ih, 1);
  const br = box.w / Math.max(box.h, 1);
  const wide = ir > br;
  const limitWidth = mode === 'contain' ? wide : !wide;
  const dw = limitWidth ? box.w : box.h * ir;
  const dh = limitWidth ? box.w / ir : box.h;
  const dx = box.x + (box.w - dw) / 2;
  const dy = box.align === 'top' ? box.y : box.align === 'bottom' ? box.y + box.h - dh : box.y + (box.h - dh) / 2;
  return { dx, dy, dw, dh };
}

function blit(
  ctx: CanvasRenderingContext2D,
  cut: Cut,
  box: Box,
  clip: (ctx: CanvasRenderingContext2D) => void,
  mode: 'contain' | 'cover'
) {
  const spot = place(box, cut.width, cut.height, mode);
  ctx.save();
  ctx.beginPath();
  clip(ctx);
  ctx.clip();
  ctx.drawImage(cut, spot.dx, spot.dy, spot.dw, spot.dh);
  ctx.restore();
}

function drawShoes(ctx: CanvasRenderingContext2D, cut: Cut, build: BodyBuild) {
  const box = shoeBox(build);
  const single = cut.height > cut.width * 0.9;
  const clipBox = (target: Box) => (c: CanvasRenderingContext2D) => {
    const r = 14;
    c.moveTo(target.x + r, target.y);
    c.arcTo(target.x + target.w, target.y, target.x + target.w, target.y + target.h, r);
    c.arcTo(target.x + target.w, target.y + target.h, target.x, target.y + target.h, r);
    c.arcTo(target.x, target.y + target.h, target.x, target.y, r);
    c.arcTo(target.x, target.y, target.x + target.w, target.y, r);
    c.closePath();
  };
  if (!single) {
    blit(ctx, cut, box, clipBox(box), 'contain');
    return;
  }
  const gap = 10;
  const footW = (box.w - gap) / 2;
  const left = { ...box, w: footW };
  const right = { ...box, x: box.x + footW + gap, w: footW };
  blit(ctx, cut, left, clipBox(left), 'contain');
  ctx.save();
  ctx.translate(right.x + right.w, 0);
  ctx.scale(-1, 1);
  blit(ctx, cut, { ...right, x: 0 }, clipBox({ ...right, x: 0 }), 'contain');
  ctx.restore();
}

async function fetchImageBlob(url: string, signal?: AbortSignal): Promise<Blob> {
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('image');
    return res.blob();
  }
  try {
    const direct = await fetch(url, { signal, mode: 'cors' });
    const type = direct.headers.get('content-type') || '';
    if (direct.ok && type.startsWith('image/')) return direct.blob();
  } catch {
    /* Shop hosts that block the browser go through the API proxy. */
  }
  const response = await axios.get(`${API_BASE}/api/fashion/garment-image`, {
    params: { url },
    responseType: 'blob',
    timeout: 20000,
    signal,
  });
  return response.data as Blob;
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}

function trimAlpha(source: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = source.getContext('2d');
  if (!ctx) return source;
  const frame = ctx.getImageData(0, 0, source.width, source.height);
  const { data, width, height } = frame;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let kept = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] < 18) continue;
      kept += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (kept < width * height * 0.04 || maxX <= minX || maxY <= minY) return source;
  const pad = 2;
  const x0 = Math.max(0, minX - pad);
  const y0 = Math.max(0, minY - pad);
  const cw = Math.min(width - x0, maxX - minX + 1 + pad * 2);
  const ch = Math.min(height - y0, maxY - minY + 1 + pad * 2);
  const out = document.createElement('canvas');
  out.width = Math.max(1, cw);
  out.height = Math.max(1, ch);
  out.getContext('2d')?.drawImage(source, x0, y0, cw, ch, 0, 0, cw, ch);
  return out;
}

/** Pull the studio backdrop off a product photo. A white shirt stays, because only background connected to the edges is cleared. */
function knockOut(image: HTMLImageElement): HTMLCanvasElement {
  const maxEdge = 520;
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(image, 0, 0, width, height);
  const frame = ctx.getImageData(0, 0, width, height);
  const { data } = frame;
  let transparent = 0;
  const sample = Math.max(1, Math.floor((width * height) / 8000));
  for (let p = 0; p < width * height; p += sample) {
    if (data[p * 4 + 3] < 20) transparent += 1;
  }
  if (transparent / Math.ceil((width * height) / sample) > 0.12) return trimAlpha(canvas);

  const corner = (x: number, y: number) => (y * width + x) * 4;
  const corners = [corner(0, 0), corner(width - 1, 0), corner(0, height - 1), corner(width - 1, height - 1)];
  let br = 0;
  let bg = 0;
  let bb = 0;
  corners.forEach((i) => {
    br += data[i];
    bg += data[i + 1];
    bb += data[i + 2];
  });
  br /= corners.length;
  bg /= corners.length;
  bb /= corners.length;
  const distAt = (i: number) => {
    const dr = data[i] - br;
    const dg = data[i + 1] - bg;
    const db = data[i + 2] - bb;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };
  const seen = new Uint8Array(width * height);
  const qx = new Int16Array(width * height);
  const qy = new Int16Array(width * height);
  let qt = 0;
  let qh = 0;
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (seen[p]) return;
    if (distAt(p * 4) > 46) return;
    seen[p] = 1;
    qx[qt] = x;
    qy[qt] = y;
    qt += 1;
  };
  for (let x = 0; x < width; x += 1) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y);
    push(width - 1, y);
  }
  while (qh < qt) {
    const x = qx[qh];
    const y = qy[qh];
    qh += 1;
    data[(y * width + x) * 4 + 3] = 0;
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }
  let kept = 0;
  let pale = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 18) continue;
    kept += 1;
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (min > 226 && max - min < 22) pale += 1;
  }
  if (kept > 0 && pale / kept < 0.4) {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 18) continue;
      const max = Math.max(data[i], data[i + 1], data[i + 2]);
      const min = Math.min(data[i], data[i + 1], data[i + 2]);
      if (min > 226 && max - min < 22) data[i + 3] = 0;
    }
  }
  if (kept < width * height * 0.08) return canvas;
  ctx.putImageData(frame, 0, 0);
  return trimAlpha(canvas);
}

async function loadCut(url: string | null | undefined, signal?: AbortSignal): Promise<Cut | null> {
  const source = (url || '').trim();
  if (!source) return null;
  try {
    const blob = await fetchImageBlob(source, signal);
    if (signal?.aborted) return null;
    const image = await blobToImage(blob);
    const cut = knockOut(image);
    const ctx = cut.getContext('2d');
    const sample = ctx?.getImageData(0, 0, Math.min(cut.width, 48), Math.min(cut.height, 48));
    const kept = sample ? [...sample.data].filter((_, index) => index % 4 === 3 && sample.data[index] > 20).length : 0;
    if (kept > 12) return cut;
    const plain = document.createElement('canvas');
    plain.width = image.width;
    plain.height = image.height;
    plain.getContext('2d')?.drawImage(image, 0, 0);
    return plain;
  } catch {
    return null;
  }
}

/** Cut the current pieces out of their product photos so they can be projected onto a 3D mannequin. */
export async function loadFitCuts(
  pieces: BodyFitPieces,
  signal?: AbortSignal
): Promise<{ top: Cut | null; bottom: Cut | null; shoes: Cut | null; dress: Cut | null; accessory: Cut | null; face: Cut | null }> {
  const dressOn = Boolean(pieces.dressUrl);
  const [top, bottom, shoes, dress, accessory, face] = await Promise.all([
    dressOn ? Promise.resolve(null) : loadCut(pieces.topUrl, signal),
    dressOn ? Promise.resolve(null) : loadCut(pieces.bottomUrl, signal),
    loadCut(pieces.shoeUrl, signal),
    dressOn ? loadCut(pieces.dressUrl, signal) : Promise.resolve(null),
    loadCut(pieces.accessoryUrl, signal),
    loadCut(pieces.faceUrl, signal),
  ]);
  return { top, bottom, shoes, dress, accessory, face };
}

/** Draw the current pieces on a male or female mannequin. No remote try-on queue. */
export async function paintBodyFit(
  canvas: HTMLCanvasElement,
  build: BodyBuild,
  pieces: BodyFitPieces,
  signal?: AbortSignal
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const token = {};
  (canvas as HTMLCanvasElement & { __fitToken?: object }).__fitToken = token;
  canvas.width = W;
  canvas.height = H;

  const draw = (cuts: { top: Cut | null; bottom: Cut | null; shoes: Cut | null; dress: Cut | null; face: Cut | null }) => {
    if (stale(canvas, token, signal)) return;
    ctx.clearRect(0, 0, W, H);
    drawBackdrop(ctx);
    drawFigure(ctx, build);
    if (cuts.dress) {
      blit(ctx, cuts.dress, dressBox(build), (c) => {
        addShirt(c, build);
        addPants(c, build);
      }, 'cover');
    } else {
      if (cuts.bottom) blit(ctx, cuts.bottom, pantsBox(build), (c) => addPants(c, build), 'cover');
      if (cuts.top) blit(ctx, cuts.top, shirtBox(build), (c) => addShirt(c, build), 'cover');
    }
    if (cuts.shoes) drawShoes(ctx, cuts.shoes, build);
    drawHead(ctx, build, cuts.face);
  };

  draw({ top: null, bottom: null, shoes: null, dress: null, face: null });
  const dressOn = Boolean(pieces.dressUrl);
  const [top, bottom, shoes, dress, face] = await Promise.all([
    dressOn ? Promise.resolve(null) : loadCut(pieces.topUrl, signal),
    dressOn ? Promise.resolve(null) : loadCut(pieces.bottomUrl, signal),
    loadCut(pieces.shoeUrl, signal),
    dressOn ? loadCut(pieces.dressUrl, signal) : Promise.resolve(null),
    loadCut(pieces.faceUrl, signal),
  ]);
  if (stale(canvas, token, signal)) return;
  draw({ top, bottom, shoes, dress, face });
}
