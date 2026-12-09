import type { MeshPoint } from "@/lib/delaunay";
import type { BeardId, HairColorId, HairId } from "@/lib/face-styles";
import { removeLightBackground } from "@/lib/remove-background";

const HAIRLINE = [127, 162, 21, 54, 103, 67, 109, 10, 338, 297, 332, 284, 251, 389, 356];
const BROW_SAMPLE = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300];
const JAW = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454];
const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LEFT_LOCK = [127, 234, 93, 132, 58, 172];
const RIGHT_LOCK = [356, 454, 323, 361, 288, 397];

export type Rgb = [number, number, number];

export type GroomingDraw = {
  color: HairColorId;
  hairImage: CanvasImageSource | null;
  beardImage: CanvasImageSource | null;
};

type Frame = {
  axis: MeshPoint;
  side: MeshPoint;
  width: number;
  height: number;
};

type Bounds = { x: number; y: number; w: number; h: number };

export function sampleHairColor(canvas: HTMLCanvasElement, points: MeshPoint[]): Rgb {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !points[10] || !points[151]) return [28, 22, 18];
  const frame = headFrame(points);
  const skin = pixel(ctx, points[151].x, points[151].y);
  const skinLum = lum(skin);
  const picked: Rgb[] = [];
  for (const distance of [14, 26, 40, 56]) {
    for (const id of HAIRLINE) {
      const point = points[id];
      if (!point) continue;
      const sample = pixel(ctx, point.x + frame.axis.x * distance, point.y + frame.axis.y * distance);
      if (sample[3] > 200 && lum(sample) < skinLum - 28 && lum(sample) > 6) picked.push([sample[0], sample[1], sample[2]]);
    }
  }
  for (const id of BROW_SAMPLE) {
    const point = points[id];
    if (!point) continue;
    const sample = pixel(ctx, point.x, point.y);
    if (sample[3] > 200 && lum(sample) < skinLum - 18) picked.push([sample[0], sample[1], sample[2]]);
  }
  if (picked.length < 6) {
    const brows = BROW_SAMPLE.map((id) => points[id]).filter(Boolean);
    const average = mean(brows.map((point) => pixel(ctx, point.x, point.y)));
    return [average[0] * 0.55, average[1] * 0.5, average[2] * 0.45];
  }
  const darkest = [...picked].sort((a, b) => lum(a) - lum(b)).slice(0, Math.max(6, Math.ceil(picked.length * 0.4)));
  return mean(darkest);
}

export function paintGrooming(canvas: HTMLCanvasElement, points: MeshPoint[], hair: HairId, beard: BeardId, draw: GroomingDraw) {
  if (!points[10] || !points[152] || !points[234] || !points[454]) return;
  const frame = headFrame(points);
  const tone = resolveColor(canvas, points, draw.color);
  const lips = scaleAbout(ids(points, LIPS), 1.12);
  if (draw.beardImage) snapImage(canvas, draw.beardImage, points, frame, "beard", tone.rgb, lips);
  else if (beard === "clean-shaven") shave(canvas, points);
  else if (beard !== "original") paintBeard(canvas, points, frame, beard, tone, lips);
  if (draw.hairImage) snapImage(canvas, draw.hairImage, points, frame, "hair", tone.rgb, []);
  else if (hair !== "original") paintHair(canvas, points, frame, hair, tone);
}

export function loadGroomingImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    void (async () => {
      try {
        const bitmap = await createImageBitmap(file);
        const maxEdge = 900;
        const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not read that PNG.");
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let clear = 0;
        let seen = 0;
        for (let index = 3; index < data.length; index += 80) {
          seen += 1;
          if (data[index] < 240) clear += 1;
        }
        if (clear > seen * 0.08) {
          resolve(await imageFrom(canvas.toDataURL("image/png")));
          return;
        }
        resolve(await imageFrom(await removeLightBackground(file)));
      } catch (reason) {
        reject(reason instanceof Error ? reason : new Error("Could not read that PNG."));
      }
    })();
  });
}

function paintBeard(canvas: HTMLCanvasElement, points: MeshPoint[], frame: Frame, beard: BeardId, tone: Tone, lips: MeshPoint[]) {
  const rand = mulberry(beard.length * 17 + 3);
  if (beard === "light-stubble" || beard === "heavy-stubble") {
    const zone = stubbleZone(points);
    const heavy = beard === "heavy-stubble";
    grow(canvas, zone, [lips], heavy ? 2 : 3.2, (ctx) => {
      if (heavy) fillPoly(ctx, zone, tone.rgb, 0.22);
      strands(ctx, zone, rand, heavy ? 3200 : 1400, frame.width * (heavy ? 0.028 : 0.016), tone, 0.4, (point) => beardDir(point, frame, points[152]), heavy ? 0.8 : 0.46, heavy ? 1.3 : 0.9);
    });
    return;
  }
  if (beard === "mustache") {
    paintMustache(canvas, points, frame, tone, rand, 0.72);
    return;
  }
  if (beard === "goatee") {
    const chin = goateeZone(points, frame);
    grow(canvas, chin, [], 2.2, (ctx) => {
      fillPoly(ctx, chin, tone.rgb, 0.9);
      strands(ctx, chin, rand, 900, frame.width * 0.045, tone, 0.55, (point) => beardDir(point, frame, points[152]), 0.9, 1.35);
    });
    paintMustache(canvas, points, frame, tone, rand, 0.84);
    return;
  }
  const zone = beard === "boxed-beard" ? boxedZone(points, frame) : fullBeardZone(points);
  grow(canvas, zone, [lips], beard === "boxed-beard" ? 1.2 : 5, (ctx) => {
    fillPoly(ctx, zone, tone.rgb, 0.94);
    strands(ctx, zone, rand, 2600, frame.width * 0.04, tone, 0.45, (point) => beardDir(point, frame, points[152]), 0.92, 1.45);
  });
  paintMustache(canvas, points, frame, tone, rand, 0.9);
}

function paintMustache(canvas: HTMLCanvasElement, points: MeshPoint[], frame: Frame, tone: Tone, rand: () => number, alpha: number) {
  const zone = mustacheZone(points);
  grow(canvas, zone, [], 1.3, (ctx) => {
    fillPoly(ctx, zone, tone.rgb, alpha);
    strands(ctx, zone, rand, 480, frame.width * 0.035, tone, 0.15, () => frame.side, alpha, 1.2);
  });
}

function paintHair(canvas: HTMLCanvasElement, points: MeshPoint[], frame: Frame, hair: HairId, tone: Tone) {
  const rand = mulberry(hair.length * 29 + 11);
  const lift = frame.height * (hair === "buzz-cut" ? 0.36 : hair === "slicked-back" || hair === "high-ponytail" ? 0.48 : hair === "textured-fringe" ? 0.4 : 0.44);
  const spread = hair === "curly-medium" || hair === "long-layers" ? 0.42 : hair === "buzz-cut" ? 0.34 : 0.28;
  const skull = capZone(points, frame, lift, spread);
  const up = hair === "buzz-cut" ? 0.55 : 1;
  grow(canvas, skull, [], hair === "buzz-cut" ? 2.5 : 4, (ctx) => {
    fillPoly(ctx, skull, tone.rgb, hair === "buzz-cut" ? 0.94 : 0.9);
    if (hair === "curly-medium") curls(ctx, skull, rand, 780, frame.width * 0.045, tone, 0.9);
    else strands(ctx, skull, rand, hair === "buzz-cut" ? 1500 : 900, frame.width * (hair === "buzz-cut" ? 0.03 : 0.12), tone, up, () => frame.axis, 0.9);
  });
  if (hair === "textured-fringe") {
    const zone = bangZone(points, frame);
    grow(canvas, zone, [], 2.2, (ctx) => {
      fillPoly(ctx, zone, tone.rgb, 0.88);
      strands(ctx, zone, rand, 640, frame.width * 0.11, tone, 0.35, (point) => fringeDir(point, frame, points[10]), 0.88);
    });
  }
  if (hair === "curly-medium" || hair === "long-layers" || hair === "bob-cut") {
    const drop = hair === "long-layers" ? frame.height * 0.7 : hair === "bob-cut" ? frame.height * 0.16 : 0;
    const bulk = frame.width * (hair === "bob-cut" ? 0.3 : hair === "long-layers" ? 0.26 : 0.22);
    for (const ids of [LEFT_LOCK, RIGHT_LOCK]) {
      const zone = sideLock(points, frame, ids, bulk, drop);
      grow(canvas, zone, [], hair === "bob-cut" ? 2 : 5, (ctx) => {
        fillPoly(ctx, zone, tone.rgb, 0.9);
        if (hair === "curly-medium") curls(ctx, zone, rand, 420, frame.width * 0.04, tone, 0.88);
        else strands(ctx, zone, rand, hair === "long-layers" ? 700 : 520, frame.width * (hair === "long-layers" ? 0.16 : 0.08), tone, 0.15, () => scale(frame.axis, -1), 0.9);
      });
    }
  }
  if (hair === "high-ponytail") {
    const zone = tailZone(points, frame);
    grow(canvas, zone, [], 3, (ctx) => {
      fillPoly(ctx, zone, tone.rgb, 0.92);
      const dir = normalize(add(scale(frame.axis, 0.12), scale(frame.side, -1)));
      strands(ctx, zone, rand, 640, frame.width * 0.2, tone, 0.95, () => dir, 0.92);
    });
  }
}

function shave(canvas: HTMLCanvasElement, points: MeshPoint[]) {
  const zone = stubbleZone(points);
  const lips = scaleAbout(ids(points, LIPS), 1.16);
  const skin = cheekTone(canvas, points);
  blendSkin(canvas, zone, [lips], skin, 2);
}

function stubbleZone(points: MeshPoint[]) {
  const jaw = ids(points, [132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361]);
  const nose = points[2] ?? points[0];
  const cheekL = lerp(points[132] ?? jaw[0], points[50] ?? points[234] ?? jaw[0], 0.28);
  const cheekR = lerp(points[361] ?? jaw[jaw.length - 1], points[280] ?? points[454] ?? jaw[jaw.length - 1], 0.28);
  const topL = lerp(points[61] ?? cheekL, nose, 0.7);
  const topR = lerp(points[291] ?? cheekR, nose, 0.7);
  return [cheekL, ...jaw, cheekR, topR, topL];
}

function mustacheZone(points: MeshPoint[]) {
  const nose = points[2] ?? points[0];
  const left = points[61] ?? points[0];
  const right = points[291] ?? points[0];
  const topL = lerp(points[37] ?? left, nose, 0.38);
  const topC = lerp(points[164] ?? points[0], nose, 0.28);
  const topR = lerp(points[267] ?? right, nose, 0.38);
  const botL = lerp(left, points[0], 0.2);
  const botC = lerp(points[0], nose, 0.06);
  const botR = lerp(right, points[0], 0.2);
  return [topL, topC, topR, botR, botC, botL];
}

function goateeZone(points: MeshPoint[], frame: Frame) {
  const lip = points[17] ?? points[152];
  const chin = add(points[152], scale(frame.axis, -frame.width * 0.03));
  const half = frame.width * 0.1;
  return [
    add(lip, scale(frame.side, -half)),
    add(lip, scale(frame.side, half)),
    lerp(chin, points[400] ?? chin, 0.55),
    chin,
    lerp(chin, points[176] ?? chin, 0.55),
  ];
}

function fullBeardZone(points: MeshPoint[]) {
  const jaw = ids(points, JAW);
  const nose = points[2] ?? points[0];
  const sideL = lerp(points[234], points[127], 0.22);
  const sideR = lerp(points[454], points[356], 0.22);
  const cheekL = lerp(points[58] ?? sideL, points[50] ?? nose, 0.42);
  const cheekR = lerp(points[288] ?? sideR, points[280] ?? nose, 0.42);
  const stashL = lerp(points[61] ?? cheekL, nose, 0.62);
  const stashR = lerp(points[291] ?? cheekR, nose, 0.62);
  return [...jaw, sideR, cheekR, stashR, stashL, cheekL, sideL];
}

function boxedZone(points: MeshPoint[], frame: Frame) {
  const left = points[172] ?? points[58];
  const right = points[397] ?? points[288];
  const lowL = points[132] ?? left;
  const lowR = points[361] ?? right;
  const chin = add(points[152], scale(frame.axis, -frame.width * 0.035));
  return [left, right, lowR, chin, lowL];
}

function capZone(points: MeshPoint[], frame: Frame, lift: number, spread: number) {
  const line = ids(points, HAIRLINE);
  const center = points[10];
  const crown = line.map((point, index) => {
    const dome = Math.sin((index / Math.max(1, line.length - 1)) * Math.PI);
    const raised = lift * (0.55 + dome * 0.6);
    return {
      x: point.x + frame.axis.x * raised + (point.x - center.x) * spread,
      y: point.y + frame.axis.y * raised + (point.y - center.y) * spread,
    };
  });
  const bottom = line.map((point) => add(point, scale(frame.axis, frame.width * 0.015)));
  return [...crown, ...bottom.reverse()];
}

function bangZone(points: MeshPoint[], frame: Frame) {
  const line = ids(points, [54, 103, 67, 109, 10, 338, 297, 332, 284]);
  const brows = ids(points, [105, 66, 107, 336, 296, 334]);
  const bottom = brows.map((point, index) => add(point, scale(frame.axis, -frame.width * 0.015 * Math.sin(index * 1.4))));
  return [...line, ...bottom.reverse()];
}

function sideLock(points: MeshPoint[], frame: Frame, landmarkIds: number[], bulk: number, drop: number) {
  const inner = ids(points, landmarkIds);
  const center = points[1] ?? points[10];
  const outer = inner.map((point) => {
    const away = normalize({ x: point.x - center.x, y: point.y - center.y });
    return add(point, scale(away, bulk));
  });
  const last = outer[outer.length - 1] ?? inner[inner.length - 1];
  const tip = add(last, scale(frame.axis, -drop));
  return [...inner, tip, ...outer.reverse()];
}

function tailZone(points: MeshPoint[], frame: Frame) {
  const origin = add(add(points[10], scale(frame.axis, frame.height * 0.16)), scale(frame.side, -frame.width * 0.42));
  const tip = add(add(origin, scale(frame.axis, frame.height * 0.08)), scale(frame.side, -frame.width * 1.05));
  const normal = { x: -frame.side.y, y: frame.side.x };
  return [
    add(origin, scale(normal, frame.width * 0.12)),
    add(tip, scale(normal, frame.width * 0.04)),
    add(tip, scale(normal, -frame.width * 0.04)),
    add(origin, scale(normal, -frame.width * 0.12)),
  ];
}

function snapImage(base: HTMLCanvasElement, image: CanvasImageSource, points: MeshPoint[], frame: Frame, kind: "hair" | "beard", rgb: Rgb, lips: MeshPoint[]) {
  const width = imageWidth(image);
  const height = imageHeight(image);
  if (!width || !height) return;
  const layer = document.createElement("canvas");
  layer.width = base.width;
  layer.height = base.height;
  const ctx = layer.getContext("2d");
  if (!ctx) return;
  const angle = Math.atan2(frame.axis.x, -frame.axis.y);
  ctx.save();
  if (kind === "hair") {
    const size = frame.width * 1.5;
    const drawn = size * (height / width);
    ctx.translate(points[10].x, points[10].y);
    ctx.rotate(angle);
    ctx.drawImage(image, -size / 2, -drawn * 0.9, size, drawn);
  } else {
    const jaw = distance(points[132], points[361]) || frame.width * 0.7;
    const size = jaw * 1.35;
    const drawn = size * (height / width);
    const anchor = points[0] ?? points[17];
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(angle);
    ctx.drawImage(image, -size / 2, drawn * 0.02, size, drawn);
  }
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = rgba(rgb, 0.38);
  ctx.fillRect(-base.width, -base.height, base.width * 2, base.height * 2);
  ctx.restore();
  if (lips.length > 2) {
    ctx.globalCompositeOperation = "destination-out";
    trace(ctx, lips);
    ctx.fill();
  }
  base.getContext("2d")?.drawImage(layer, 0, 0);
}

function grow(base: HTMLCanvasElement, polygon: MeshPoint[], holes: MeshPoint[][], feather: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const bounds = boundsOf(polygon, Math.ceil(feather) + 2);
  if (bounds.w < 2 || bounds.h < 2) return;
  const layer = document.createElement("canvas");
  layer.width = bounds.w;
  layer.height = bounds.h;
  const ctx = layer.getContext("2d");
  const mask = document.createElement("canvas");
  mask.width = bounds.w;
  mask.height = bounds.h;
  const maskCtx = mask.getContext("2d");
  if (!ctx || !maskCtx) return;
  ctx.translate(-bounds.x, -bounds.y);
  draw(ctx);
  maskCtx.translate(-bounds.x, -bounds.y);
  if (feather > 0.4) maskCtx.filter = `blur(${feather}px)`;
  trace(maskCtx, polygon);
  maskCtx.fillStyle = "#fff";
  maskCtx.fill();
  maskCtx.filter = "none";
  if (holes.length) {
    maskCtx.globalCompositeOperation = "destination-out";
    for (const hole of holes) {
      trace(maskCtx, hole);
      maskCtx.fill();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  base.getContext("2d")?.drawImage(layer, bounds.x, bounds.y);
}

function strands(ctx: CanvasRenderingContext2D, polygon: MeshPoint[], rand: () => number, count: number, length: number, tone: Tone, upward: number, direction: (point: MeshPoint) => MeshPoint, alpha: number, width = 1) {
  const bounds = boundsOf(polygon, 0);
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  for (let index = 0; index < count; index += 1) {
    const origin = reject(polygon, bounds, rand);
    if (!origin) continue;
    const dir = jitter(direction(origin), rand, 0.7);
    const end = add(origin, scale(dir, length * (0.45 + rand() * 0.7)));
    ctx.strokeStyle = shade(tone, rand, alpha * (0.55 + rand() * 0.45));
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    const bend = scale({ x: -dir.y, y: dir.x }, (rand() - 0.5) * length * 0.35 * upward);
    ctx.quadraticCurveTo((origin.x + end.x) / 2 + bend.x, (origin.y + end.y) / 2 + bend.y, end.x, end.y);
    ctx.stroke();
  }
}

function curls(ctx: CanvasRenderingContext2D, polygon: MeshPoint[], rand: () => number, count: number, radius: number, tone: Tone, alpha: number) {
  const bounds = boundsOf(polygon, 0);
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.8, radius * 0.18);
  for (let index = 0; index < count; index += 1) {
    const origin = reject(polygon, bounds, rand);
    if (!origin) continue;
    ctx.strokeStyle = shade(tone, rand, alpha);
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, radius * (0.65 + rand() * 0.7), rand() * Math.PI * 2, rand() * Math.PI * 2 + 1.2 + rand());
    ctx.stroke();
  }
}

function blendSkin(canvas: HTMLCanvasElement, polygon: MeshPoint[], holes: MeshPoint[][], skin: Rgb, radius: number) {
  const raw = boundsOf(polygon, radius + 2);
  const bounds = {
    x: Math.max(0, raw.x),
    y: Math.max(0, raw.y),
    w: Math.min(canvas.width, raw.x + raw.w) - Math.max(0, raw.x),
    h: Math.min(canvas.height, raw.y + raw.h) - Math.max(0, raw.y),
  };
  if (bounds.w < 2 || bounds.h < 2) return;
  const mask = document.createElement("canvas");
  mask.width = bounds.w;
  mask.height = bounds.h;
  const maskCtx = mask.getContext("2d");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!maskCtx || !ctx) return;
  maskCtx.translate(-bounds.x, -bounds.y);
  trace(maskCtx, polygon);
  maskCtx.fillStyle = "#fff";
  maskCtx.fill();
  if (holes.length) {
    maskCtx.globalCompositeOperation = "destination-out";
    for (const hole of holes) {
      trace(maskCtx, hole);
      maskCtx.fill();
    }
  }
  const cover = maskCtx.getImageData(0, 0, bounds.w, bounds.h).data;
  const image = ctx.getImageData(bounds.x, bounds.y, bounds.w, bounds.h);
  const blurred = blur(image.data, bounds.w, bounds.h, radius);
  const skinLum = lum(skin);
  for (let index = 0; index < cover.length; index += 4) {
    const amount = cover[index + 3] / 255;
    if (amount < 0.04) continue;
    const pixelIndex = index;
    const red = image.data[pixelIndex];
    const green = image.data[pixelIndex + 1];
    const blue = image.data[pixelIndex + 2];
    const darkness = Math.max(0, skinLum - lum([red, green, blue, 255])) / 42;
    const mix = amount * Math.min(0.9, 0.45 + darkness);
    image.data[pixelIndex] = clampByte(red * (1 - mix) + (blurred[pixelIndex] * 0.45 + skin[0] * 0.55) * mix);
    image.data[pixelIndex + 1] = clampByte(green * (1 - mix) + (blurred[pixelIndex + 1] * 0.45 + skin[1] * 0.55) * mix);
    image.data[pixelIndex + 2] = clampByte(blue * (1 - mix) + (blurred[pixelIndex + 2] * 0.45 + skin[2] * 0.55) * mix);
  }
  ctx.putImageData(image, bounds.x, bounds.y);
}

function cheekTone(canvas: HTMLCanvasElement, points: MeshPoint[]): Rgb {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const samples = [50, 280, 117, 346].map((id) => points[id]).filter(Boolean);
  if (!ctx || !samples.length) return [196, 156, 132];
  return mean(samples.map((point) => pixel(ctx, point.x, point.y)));
}

type Tone = { rgb: Rgb; gray: boolean };

function resolveColor(canvas: HTMLCanvasElement, points: MeshPoint[], color: HairColorId): Tone {
  if (color === "black") return { rgb: [22, 18, 16], gray: false };
  if (color === "dark-brown") return { rgb: [74, 44, 28], gray: false };
  if (color === "auburn") return { rgb: [138, 58, 32], gray: false };
  if (color === "blonde") return { rgb: [214, 176, 104], gray: false };
  if (color === "salt-pepper") return { rgb: [52, 48, 44], gray: true };
  return { rgb: sampleHairColor(canvas, points), gray: false };
}

function shade(tone: Tone, rand: () => number, alpha: number) {
  const gray = tone.gray && rand() < 0.4;
  const source = gray ? [176, 174, 168] : tone.rgb;
  const scaleBy = 0.62 + rand() * 0.55;
  return rgba([source[0] * scaleBy, source[1] * scaleBy, source[2] * scaleBy], alpha);
}

function fillPoly(ctx: CanvasRenderingContext2D, polygon: MeshPoint[], rgb: Rgb, alpha: number) {
  trace(ctx, polygon);
  ctx.fillStyle = rgba(rgb, alpha);
  ctx.fill();
}

function headFrame(points: MeshPoint[]): Frame {
  const forehead = points[10];
  const chin = points[152];
  const axis = normalize({ x: forehead.x - chin.x, y: forehead.y - chin.y });
  const side = { x: -axis.y, y: axis.x };
  return {
    axis,
    side,
    width: distance(points[234], points[454]) || 180,
    height: distance(forehead, chin) || 220,
  };
}

function beardDir(point: MeshPoint, frame: Frame, chin: MeshPoint) {
  const away = normalize({ x: point.x - chin.x, y: point.y - chin.y });
  return normalize(add(scale(frame.axis, -0.82), scale(away, 0.38)));
}

function fringeDir(point: MeshPoint, frame: Frame, center: MeshPoint) {
  const away = { x: point.x - center.x, y: point.y - center.y };
  return normalize(add(scale(frame.axis, -0.75), scale(normalize(away), 0.25)));
}

function reject(polygon: MeshPoint[], bounds: Bounds, rand: () => number) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const point = { x: bounds.x + rand() * bounds.w, y: bounds.y + rand() * bounds.h };
    if (contains(polygon, point.x, point.y)) return point;
  }
  return null;
}

function blur(pixels: Uint8ClampedArray, width: number, height: number, radius: number) {
  const source = Float32Array.from(pixels);
  const horizontal = new Float32Array(source.length);
  const output = new Float32Array(source.length);
  const span = Math.max(1, radius);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let offset = -span; offset <= span; offset += 1) {
        const sampleX = Math.min(width - 1, Math.max(0, x + offset));
        const index = (y * width + sampleX) * 4;
        red += source[index];
        green += source[index + 1];
        blue += source[index + 2];
        count += 1;
      }
      const target = (y * width + x) * 4;
      horizontal[target] = red / count;
      horizontal[target + 1] = green / count;
      horizontal[target + 2] = blue / count;
    }
  }
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let offset = -span; offset <= span; offset += 1) {
        const sampleY = Math.min(height - 1, Math.max(0, y + offset));
        const index = (sampleY * width + x) * 4;
        red += horizontal[index];
        green += horizontal[index + 1];
        blue += horizontal[index + 2];
        count += 1;
      }
      const target = (y * width + x) * 4;
      output[target] = red / count;
      output[target + 1] = green / count;
      output[target + 2] = blue / count;
    }
  }
  return output;
}

function ids(points: MeshPoint[], landmarkIds: number[]) {
  return landmarkIds.map((id) => points[id]).filter((point): point is MeshPoint => Boolean(point));
}

function scaleAbout(polygon: MeshPoint[], scaleBy: number) {
  if (!polygon.length) return polygon;
  const center = polygon.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), { x: 0, y: 0 });
  center.x /= polygon.length;
  center.y /= polygon.length;
  return polygon.map((point) => ({ x: center.x + (point.x - center.x) * scaleBy, y: center.y + (point.y - center.y) * scaleBy }));
}

function boundsOf(polygon: MeshPoint[], pad: number): Bounds {
  const xs = polygon.map((point) => point.x);
  const ys = polygon.map((point) => point.y);
  const x = Math.floor(Math.min(...xs) - pad);
  const y = Math.floor(Math.min(...ys) - pad);
  const right = Math.ceil(Math.max(...xs) + pad);
  const bottom = Math.ceil(Math.max(...ys) + pad);
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) };
}

function trace(ctx: CanvasRenderingContext2D, polygon: MeshPoint[]) {
  ctx.beginPath();
  polygon.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
  ctx.closePath();
}

function contains(polygon: MeshPoint[], x: number, y: number) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const current = polygon[index];
    const prior = polygon[previous];
    const hit = current.y > y !== prior.y > y && x < ((prior.x - current.x) * (y - current.y)) / (prior.y - current.y || 1e-6) + current.x;
    if (hit) inside = !inside;
  }
  return inside;
}

function pixel(ctx: CanvasRenderingContext2D | null, x: number, y: number): [number, number, number, number] {
  if (!ctx) return [0, 0, 0, 0];
  const px = Math.max(0, Math.min(ctx.canvas.width - 1, Math.round(x)));
  const py = Math.max(0, Math.min(ctx.canvas.height - 1, Math.round(y)));
  const data = ctx.getImageData(px, py, 1, 1).data;
  return [data[0], data[1], data[2], data[3]];
}

function mean(colors: Array<[number, number, number] | [number, number, number, number]>): Rgb {
  if (!colors.length) return [32, 26, 22];
  const total = colors.reduce((sum, color) => [sum[0] + color[0], sum[1] + color[1], sum[2] + color[2]], [0, 0, 0]);
  return [total[0] / colors.length, total[1] / colors.length, total[2] / colors.length];
}

function lum(color: [number, number, number] | [number, number, number, number]) {
  return color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
}

function rgba(rgb: [number, number, number] | Rgb, alpha: number) {
  return `rgba(${clampByte(rgb[0])}, ${clampByte(rgb[1])}, ${clampByte(rgb[2])}, ${alpha})`;
}

function imageFrom(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read that PNG."));
    image.src = src;
  });
}

function imageWidth(image: CanvasImageSource) {
  if (image instanceof HTMLImageElement) return image.naturalWidth;
  if (image instanceof HTMLCanvasElement) return image.width;
  if (image instanceof ImageBitmap) return image.width;
  return 0;
}

function imageHeight(image: CanvasImageSource) {
  if (image instanceof HTMLImageElement) return image.naturalHeight;
  if (image instanceof HTMLCanvasElement) return image.height;
  if (image instanceof ImageBitmap) return image.height;
  return 0;
}

function mulberry(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function jitter(direction: MeshPoint, rand: () => number, amount: number) {
  const angle = (rand() - 0.5) * amount;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: direction.x * cos - direction.y * sin, y: direction.x * sin + direction.y * cos };
}

function lerp(a: MeshPoint, b: MeshPoint, t: number) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function add(a: MeshPoint, b: MeshPoint) {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scale(point: MeshPoint, amount: number) {
  return { x: point.x * amount, y: point.y * amount };
}

function normalize(point: MeshPoint) {
  const length = Math.hypot(point.x, point.y) || 1;
  return { x: point.x / length, y: point.y / length };
}

function distance(a?: MeshPoint, b?: MeshPoint) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clampByte(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}
