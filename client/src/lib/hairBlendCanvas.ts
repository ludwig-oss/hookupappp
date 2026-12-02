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

function isSkin(r: number, g: number, b: number) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  if (y < 40 || y > 240) return false;
  if (saturation(r, g, b) < 14) return false;
  const cb = 128 - 0.168736 * r - 0.331364 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cr > 136 && cr < 182 && cb > 78 && cb < 132;
}

function dist(a: number[], b: number[]) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

/** Drop a flat backdrop that touches the edges, then drop skin so the reference face and eyes go. */
function isolateHair(img: HTMLImageElement): { canvas: HTMLCanvasElement; pose: HairPose; cutoff: number | null } {
  const w = img.width;
  const h = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, pose: 'front', cutoff: null };
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  const at = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return [d[i], d[i + 1], d[i + 2]];
  };

  const tl = at(1, 1);
  const tr = at(w - 2, 1);
  const cornersClose = dist(tl, tr) < 80;
  const bg = [(tl[0] + tr[0]) / 2, (tl[1] + tr[1]) / 2, (tl[2] + tr[2]) / 2];
  const seen = new Uint8Array(w * h);
  if (cornersClose) {
    const stack: number[] = [];
    for (let x = 0; x < w; x++) {
      stack.push(x, 0, x, h - 1);
    }
    for (let y = 0; y < h; y++) stack.push(0, y, w - 1, y);
    while (stack.length) {
      const y = stack.pop() as number;
      const x = stack.pop() as number;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const p = y * w + x;
      if (seen[p]) continue;
      seen[p] = 1;
      const i = p * 4;
      if (dist([d[i], d[i + 1], d[i + 2]], bg) > 52) continue;
      d[i + 3] = 0;
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
  }

  let skinN = 0;
  let skinX = 0;
  let faceTop = h;
  const x0 = Math.floor(w * 0.18);
  const x1 = Math.floor(w * 0.82);
  for (let y = Math.floor(h * 0.12); y < h; y++) {
    let rowSkin = 0;
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 20 || !isSkin(d[i], d[i + 1], d[i + 2])) continue;
      rowSkin++;
      skinN++;
      skinX += x;
    }
    if (rowSkin / Math.max(1, x1 - x0) > 0.34) {
      faceTop = y;
      break;
    }
  }
  const pose: HairPose =
    skinN < w * h * 0.015
      ? 'back'
      : skinX / Math.max(1, skinN) < w * 0.38
        ? 'left'
        : skinX / Math.max(1, skinN) > w * 0.62
          ? 'right'
          : 'front';
  const cutoff = pose === 'back' ? null : Math.max(8, faceTop);
  if (cutoff != null) {
    for (let y = cutoff; y < h; y++) {
      for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] = 0;
    }
  }
  ctx.putImageData(image, 0, 0);
  return { canvas, pose, cutoff };
}

function hairBox(canvas: HTMLCanvasElement, cutoffY: number | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { width: w, height: h } = canvas;
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let n = 0;
  const limit = cutoffY == null ? h : cutoffY;
  for (let y = 0; y < limit; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] < 40) continue;
      n++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (n < 30 || maxX <= minX || maxY <= minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Keeps the demo face. Lifts only the hair out of the reference, seats it on the crown,
 * and turns the head when the reference is a side view.
 */
export async function paintHairBlend(
  canvas: HTMLCanvasElement,
  headUrl: string,
  hairUrl: string | null,
  shift = 0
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

  let pose: HairPose = 'front';
  let hairCanvas: HTMLCanvasElement | null = null;
  let box: { x: number; y: number; w: number; h: number } | null = null;
  if (hairUrl) {
    const hair = await loadImage(hairUrl);
    const isolated = isolateHair(hair);
    pose = isolated.pose;
    hairCanvas = isolated.canvas;
    box = hairBox(isolated.canvas, isolated.cutoff);
    if (box && pose === 'back') box = { ...box, h: Math.max(8, Math.round(box.h * 0.55)) };
    if (box && shift > 0) {
      box = { ...box, y: Math.min(box.y + Math.round(box.h * shift), isolated.canvas.height - 8) };
    }
  }

  const turn = pose === 'left' ? -1 : pose === 'right' ? 1 : 0;
  const headTop = Math.round(h * 0.16);
  const fit = w / head.width;
  const fullH = head.height * fit;
  const drawW = turn ? w * 0.7 : w;
  const drawH = fullH * (drawW / w);
  const dx = (w - drawW) / 2 + turn * w * 0.06;
  ctx.drawImage(head, dx, headTop, drawW, drawH);
  if (!hairCanvas || !box) return pose;

  const hairline = headTop + drawH * 0.18;
  const room = Math.max(24, hairline - 6);
  const targetW = w * (turn ? 0.7 : 0.82);
  let scale = targetW / box.w;
  if (box.h * scale > room) scale = room / box.h;
  const tw = Math.max(8, box.w * scale);
  const th = Math.max(8, box.h * scale);
  const x = turn ? w / 2 + turn * w * 0.02 - tw / 2 : (w - tw) / 2;
  const y = Math.max(0, hairline - th);

  const sprite = document.createElement('canvas');
  sprite.width = Math.ceil(tw);
  sprite.height = Math.ceil(th);
  const sctx = sprite.getContext('2d');
  if (!sctx) return pose;
  sctx.drawImage(hairCanvas, box.x, box.y, box.w, box.h, 0, 0, sprite.width, sprite.height);
  sctx.globalCompositeOperation = 'destination-in';
  const fade = sctx.createLinearGradient(0, sprite.height * 0.72, 0, sprite.height);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = fade;
  sctx.fillRect(0, 0, sprite.width, sprite.height);
  const oval = sctx.createRadialGradient(
    sprite.width / 2,
    sprite.height * 0.45,
    Math.min(sprite.width, sprite.height) * 0.15,
    sprite.width / 2,
    sprite.height * 0.42,
    Math.max(sprite.width, sprite.height) * 0.58
  );
  oval.addColorStop(0, 'rgba(0,0,0,1)');
  oval.addColorStop(0.72, 'rgba(0,0,0,1)');
  oval.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = oval;
  sctx.fillRect(0, 0, sprite.width, sprite.height);

  ctx.drawImage(sprite, x, y);
  return pose;
}
