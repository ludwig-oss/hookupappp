function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

export type HairPose = 'front' | 'left' | 'right' | 'back';

function saturation(r: number, g: number, b: number) {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

function lum(r: number, g: number, b: number) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function dist(a: number[], b: number[]) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

function hueOf(r: number, g: number, b: number) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return null;
  const delta = max - min;
  let h = 0;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  if (h < 0) h += 6;
  return h * 60;
}

function hueClose(a: number | null, b: number | null) {
  if (a == null || b == null) return false;
  let delta = Math.abs(a - b) % 360;
  if (delta > 180) delta = 360 - delta;
  return delta < 38;
}

function localVar(d: Uint8ClampedArray, w: number, h: number, x: number, y: number) {
  let n = 0;
  let sum = 0;
  const vals: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const i = (yy * w + xx) * 4;
      const yv = lum(d[i], d[i + 1], d[i + 2]);
      vals.push(yv);
      sum += yv;
      n++;
    }
  }
  const mean = sum / Math.max(1, n);
  let v = 0;
  for (const value of vals) v += (value - mean) * (value - mean);
  return v / Math.max(1, n);
}

/** Where the scalp starts in the portrait, as a fraction of the photo height. */
function crownFraction(head: HTMLImageElement) {
  const sample = document.createElement('canvas');
  sample.width = 48;
  sample.height = head.height;
  const sctx = sample.getContext('2d');
  if (!sctx) return 0.1;
  sctx.drawImage(head, head.width * 0.32, 0, head.width * 0.36, head.height, 0, 0, 48, head.height);
  const d = sctx.getImageData(0, 0, 48, head.height).data;
  const bg = [d[0], d[1], d[2]];
  for (let y = 2; y < head.height; y++) {
    let diff = 0;
    for (let x = 0; x < 48; x++) {
      const i = (y * 48 + x) * 4;
      diff += Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]);
    }
    if (diff / 48 > 70) return y / head.height;
  }
  return 0.1;
}

/**
 * Pull the hairstyle off its photo. Flat backdrop and the reference face go.
 * The hair mass stays, ready to be enlarged onto the front of the demo head.
 */
function extractHair(img: HTMLImageElement) {
  const w = img.width;
  const h = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, 0, x, h - 1);
  for (let y = 0; y < h; y++) stack.push(0, y, w - 1, y);
  while (stack.length) {
    const y = stack.pop() as number;
    const x = stack.pop() as number;
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p = y * w + x;
    if (seen[p]) continue;
    seen[p] = 1;
    const i = p * 4;
    d[i + 3] = 0;
    const c = [d[i], d[i + 1], d[i + 2]];
    const neighbors = [x + 1, y, x - 1, y, x, y + 1, x, y - 1];
    for (let n = 0; n < neighbors.length; n += 2) {
      const nx = neighbors[n];
      const ny = neighbors[n + 1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[ny * w + nx]) continue;
      const j = (ny * w + nx) * 4;
      if (dist([d[j], d[j + 1], d[j + 2]], c) > 18) continue;
      if (localVar(d, w, h, nx, ny) > 8) continue;
      stack.push(nx, ny);
    }
  }

  const border: number[][] = [];
  for (let x = 0; x < w; x += 2) {
    const i = x * 4;
    border.push([d[i], d[i + 1], d[i + 2]]);
  }
  const vivid = border.filter((p) => saturation(p[0], p[1], p[2]) > 55);
  if (vivid.length > border.length * 0.45) {
    vivid.sort((a, b) => lum(a[0], a[1], a[2]) - lum(b[0], b[1], b[2]));
    const bgHue = hueOf(vivid[vivid.length >> 1][0], vivid[vivid.length >> 1][1], vivid[vivid.length >> 1][2]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const yv = lum(d[i], d[i + 1], d[i + 2]);
        if (yv < 48 || saturation(d[i], d[i + 1], d[i + 2]) < 40) continue;
        if (hueClose(hueOf(d[i], d[i + 1], d[i + 2]), bgHue)) d[i + 3] = 0;
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const yv = lum(d[i], d[i + 1], d[i + 2]);
      if (saturation(d[i], d[i + 1], d[i + 2]) < 18 && yv > 30 && yv < 220) d[i + 3] = 0;
    }
  }

  const cut = Math.floor(h * 0.5);
  for (let y = cut; y < h; y++) {
    for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] = 0;
  }

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let n = 0;
  let cx = 0;
  let cy = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] < 16) continue;
      n++;
      cx += x;
      cy += y;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  ctx.putImageData(image, 0, 0);
  if (n < 40 || maxX <= minX || maxY <= minY) return null;
  return {
    canvas,
    box: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, cx: cx / n, cy: cy / n },
  };
}

/**
 * Enlarges the hairstyle, seats it on the front of the scalp, and feathers it
 * into the studio background so the reference face stays out.
 */
export async function paintHairBlend(
  canvas: HTMLCanvasElement,
  headUrl: string,
  hairUrl: string | null,
  _shift = 0
): Promise<HairPose> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'front';
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const head = await loadImage(headUrl);
  const bg = document.createElement('canvas');
  bg.width = 1;
  bg.height = 1;
  bg.getContext('2d')?.drawImage(head, 4, 4, 1, 1, 0, 0, 1, 1);
  const bgPx = bg.getContext('2d')?.getImageData(0, 0, 1, 1).data;
  ctx.fillStyle = bgPx ? `rgb(${bgPx[0]},${bgPx[1]},${bgPx[2]})` : '#cfc6be';
  ctx.fillRect(0, 0, w, h);

  let extracted: ReturnType<typeof extractHair> = null;
  if (hairUrl) {
    const hair = await loadImage(hairUrl);
    extracted = extractHair(hair);
  }

  const headTop = Math.round(h * 0.2);
  const fit = w / head.width;
  const drawH = head.height * fit;
  const drawW = w;
  ctx.drawImage(head, 0, headTop, drawW, drawH);
  if (!extracted) return 'front';

  const { canvas: hairCanvas, box } = extracted;
  const crown = headTop + crownFraction(head) * drawH;
  const seat = crown + drawH * 0.13;
  let tw = drawW * 0.62;
  let th = box.h * (tw / box.w);
  const room = Math.max(160, seat - 8);
  if (th > room) {
    th = room;
    tw = box.w * (th / box.h);
  }
  if (th < drawH * 0.28) {
    th = drawH * 0.34;
    tw = Math.min(drawW * 0.78, box.w * (th / box.h));
  }

  const sprite = document.createElement('canvas');
  sprite.width = Math.max(8, Math.ceil(tw));
  sprite.height = Math.max(8, Math.ceil(th));
  const sctx = sprite.getContext('2d');
  if (!sctx) return 'front';
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(hairCanvas, box.x, box.y, box.w, box.h, 0, 0, sprite.width, sprite.height);
  sctx.globalCompositeOperation = 'destination-in';
  const oval = sctx.createRadialGradient(
    sprite.width / 2,
    sprite.height * 0.46,
    Math.min(sprite.width, sprite.height) * 0.2,
    sprite.width / 2,
    sprite.height * 0.46,
    Math.max(sprite.width, sprite.height) * 0.56
  );
  oval.addColorStop(0, 'rgba(0,0,0,1)');
  oval.addColorStop(0.72, 'rgba(0,0,0,1)');
  oval.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = oval;
  sctx.fillRect(0, 0, sprite.width, sprite.height);
  const fade = sctx.createLinearGradient(0, sprite.height * 0.86, 0, sprite.height);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = fade;
  sctx.fillRect(0, 0, sprite.width, sprite.height);

  const massX = ((box.cx - box.x) / box.w) * sprite.width;
  const x = w / 2 - massX;
  const y = Math.max(0, seat - sprite.height);
  ctx.drawImage(sprite, x, y);
  return 'front';
}
