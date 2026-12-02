export type ClothKind =
  | 'jacket'
  | 'shirt'
  | 'coat'
  | 'corset'
  | 'pants'
  | 'wide'
  | 'skirt'
  | 'shorts'
  | 'dress'
  | 'boot'
  | 'heel'
  | 'sneaker'
  | 'flat'
  | 'shoe'
  | 'bag'
  | 'necklace'
  | 'glasses'
  | 'hat'
  | 'belt';

export type ClothFinish = 'leather' | 'silk' | 'denim' | 'soft' | 'pattern';

export type LookalikeCloth = {
  canvas: HTMLCanvasElement;
  finish: ClothFinish;
  repeat: [number, number];
};

/** What the piece is, from the shop or Pinterest title, so the cloth can be cut to that shape. */
export function clothKind(
  title: string | null | undefined,
  slot: 'top' | 'bottom' | 'shoes' | 'dress' | 'accessory'
): ClothKind {
  const text = (title || '').toLowerCase();
  if (slot === 'accessory') {
    if (/glass|sunglass/.test(text)) return 'glasses';
    if (/hat|cap|beret|headband/.test(text)) return 'hat';
    if (/belt/.test(text)) return 'belt';
    if (/necklace|chain|jewel|earring|ring/.test(text)) return 'necklace';
    return 'bag';
  }
  if (slot === 'dress') return 'dress';
  if (slot === 'shoes') {
    if (/heel|stiletto|court|pump/.test(text)) return 'heel';
    if (/boot/.test(text)) return 'boot';
    if (/sneaker|runner|trainer|air force|jordan|dunk|yeezy|nike|adidas|force 1|low retro/.test(text)) return 'sneaker';
    if (/flat|ballet|loafer/.test(text)) return 'flat';
    return 'shoe';
  }
  if (slot === 'bottom') {
    if (/skirt|slip/.test(text)) return 'skirt';
    if (/short/.test(text)) return 'shorts';
    if (/wide|flare|bootcut/.test(text)) return 'wide';
    return 'pants';
  }
  if (/corset|bustier/.test(text)) return 'corset';
  if (/coat|trench|wrap/.test(text)) return 'coat';
  if (/bomber|jacket|blazer|peplum/.test(text)) return 'jacket';
  return 'shirt';
}

const PRINT = /snake|plaid|pinstripe|stripe|jacquard|leopard|check|tartan|print/;

function finishOf(title: string, printed: boolean): ClothFinish {
  const text = title.toLowerCase();
  if (printed) return 'pattern';
  if (/leather|bomber|boot|loafer|sneaker|harness/.test(text)) return 'leather';
  if (/silk|satin|velvet/.test(text)) return 'silk';
  if (/denim|jean|chino/.test(text)) return 'denim';
  return 'soft';
}

function clampByte(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function grainCanvas(r: number, g: number, b: number, finish: ClothFinish) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const spread = finish === 'leather' ? 22 : finish === 'denim' ? 16 : finish === 'silk' ? 8 : 12;
  const image = ctx.createImageData(96, 96);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = (Math.random() - 0.5) * spread;
    image.data[i] = clampByte(r + n);
    image.data[i + 1] = clampByte(g + n * 0.92);
    image.data[i + 2] = clampByte(b + n * 0.85);
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  if (finish === 'denim') {
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let y = 4; y < 96; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(96, y);
      ctx.stroke();
    }
  }
  return canvas;
}

type Cell = { opaque: number; mean: [number, number, number]; variance: number; x: number; y: number; w: number; h: number };

function cellsOf(cut: HTMLCanvasElement): { cells: Cell[]; pixels: ImageData } | null {
  const ctx = cut.getContext('2d', { willReadFrequently: true });
  if (!ctx || cut.width < 4 || cut.height < 4) return null;
  const pixels = ctx.getImageData(0, 0, cut.width, cut.height);
  const data = pixels.data;
  let minX = cut.width;
  let minY = cut.height;
  let maxX = 0;
  let maxY = 0;
  let any = false;
  for (let y = 0; y < cut.height; y += 2) {
    for (let x = 0; x < cut.width; x += 2) {
      if (data[(y * cut.width + x) * 4 + 3] < 40) continue;
      any = true;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (!any) return null;
  const bw = Math.max(3, maxX - minX);
  const bh = Math.max(3, maxY - minY);
  const cells: Cell[] = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const x = Math.floor(minX + (bw * col) / 3);
      const y = Math.floor(minY + (bh * row) / 3);
      const w = Math.max(2, Math.floor(bw / 3));
      const h = Math.max(2, Math.floor(bh / 3));
      let n = 0;
      let opaque = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let r2 = 0;
      let g2 = 0;
      let b2 = 0;
      for (let yy = y; yy < y + h; yy += 2) {
        for (let xx = x; xx < x + w; xx += 2) {
          const i = (yy * cut.width + xx) * 4;
          n += 1;
          if (data[i + 3] < 48) continue;
          opaque += 1;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          r2 += data[i] * data[i];
          g2 += data[i + 1] * data[i + 1];
          b2 += data[i + 2] * data[i + 2];
        }
      }
      const mean: [number, number, number] = opaque ? [r / opaque, g / opaque, b / opaque] : [180, 170, 160];
      const variance = opaque
        ? (r2 / opaque - mean[0] * mean[0] + (g2 / opaque - mean[1] * mean[1]) + (b2 / opaque - mean[2] * mean[2])) / 3
        : 0;
      cells.push({ opaque: n ? opaque / n : 0, mean, variance, x, y, w, h });
    }
  }
  return { cells, pixels };
}

/**
 * The shop photo is a flat product shot. Pull its cloth — color, grain, or print —
 * and hand back a swatch that can be cut onto a body. Zippers and empty background stay out.
 */
export function lookalikeCloth(cut: HTMLCanvasElement, title: string): LookalikeCloth | null {
  const found = cellsOf(cut);
  if (!found) return null;
  const printed = PRINT.test(title);
  const finish = finishOf(title, printed);
  const colors = mainColors(found.pixels);
  if (!printed) {
    return { canvas: grainCanvas(colors[0][0], colors[0][1], colors[0][2], finish), finish, repeat: [2, 3] };
  }
  return { canvas: paintPrint(title, colors), finish, repeat: [3, 4] };
}

function mainColors(pixels: ImageData): [number, number, number][] {
  const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] < 48) continue;
    const lum = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (lum > 236 && max - min < 22) continue;
    const key = `${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`;
    const bucket = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    bucket.n += 1;
    bucket.r += data[i];
    bucket.g += data[i + 1];
    bucket.b += data[i + 2];
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((a, b) => b.n - a.n);
  const mean = (bucket: { n: number; r: number; g: number; b: number }): [number, number, number] => [
    bucket.r / bucket.n,
    bucket.g / bucket.n,
    bucket.b / bucket.n,
  ];
  if (!ranked[0]) return [[40, 40, 40], [210, 200, 180]];
  const first = mean(ranked[0]);
  const candidate: [number, number, number] =
    ranked[1] && ranked[1].n > ranked[0].n * 0.15
      ? mean(ranked[1])
      : [Math.min(255, first[0] + 90), Math.min(255, first[1] + 80), Math.min(255, first[2] + 60)];
  const lum = (color: [number, number, number]) => color[0] * 0.3 + color[1] * 0.59 + color[2] * 0.11;
  const second: [number, number, number] = Math.abs(lum(first) - lum(candidate)) > 70 ? candidate : lum(first) < 150 ? [232, 214, 186] : [28, 26, 24];
  return [first, second];
}

function paintPrint(title: string, colors: [number, number, number][]) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const css = (color: [number, number, number]) => `rgb(${color.map((n) => Math.round(n)).join(',')})`;
  ctx.fillStyle = css(colors[0]);
  ctx.fillRect(0, 0, 96, 96);
  ctx.fillStyle = css(colors[1]);
  const text = title.toLowerCase();
  if (/pinstripe|stripe/.test(text)) {
    for (let x = 0; x < 96; x += 8) ctx.fillRect(x, 0, 2, 96);
  } else if (/plaid|check|tartan/.test(text)) {
    for (let i = 0; i < 96; i += 16) {
      ctx.fillRect(i, 0, 4, 96);
      ctx.fillRect(0, i, 96, 4);
    }
  } else {
    for (let y = 0; y < 112; y += 14) {
      const shift = Math.floor(y / 14) % 2 ? 10 : 0;
      for (let x = -10; x < 110; x += 20) {
        ctx.beginPath();
        ctx.ellipse(x + shift, y, 9, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return canvas;
}
