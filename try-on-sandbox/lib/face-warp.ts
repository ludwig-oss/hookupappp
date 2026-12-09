import { triangulate, type MeshPoint, type Triangle } from "@/lib/delaunay";
import type { BrowId, ChinId, EyeId, FaceSelection, NoseId, RetouchId } from "@/lib/face-styles";
import { paintGrooming, type GroomingDraw } from "@/lib/grooming";

const RIGHT_SPINE = [70, 63, 105, 66, 107];
const RIGHT_LOWER = [46, 53, 52, 65, 55];
const LEFT_SPINE = [300, 293, 334, 296, 336];
const LEFT_LOWER = [276, 283, 282, 295, 285];
const LEFT_JAW = [148, 176, 149, 150, 136, 172, 58, 132];
const RIGHT_JAW = [377, 400, 378, 379, 365, 397, 288, 361];
const RIGHT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const LEFT_EYE = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const RIGHT_UPPER = [246, 161, 160, 159, 158, 157, 173];
const LEFT_UPPER = [466, 388, 387, 386, 385, 384, 398];
const RIGHT_IRIS = [468, 469, 470, 471, 472];
const LEFT_IRIS = [473, 474, 475, 476, 477];
const BRIDGE = [6, 197, 195, 5];
const TIP = [1, 4];
const NOSE_LEFT = [48, 115, 220, 45, 64, 98, 97];
const NOSE_RIGHT = [278, 344, 440, 275, 294, 327, 326];
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const NOSTRILS = [98, 97, 2, 326, 327];

export type TrackedFace = {
  source: HTMLCanvasElement;
  points: MeshPoint[];
  triangles: Triangle[];
  anchors: number;
};

export function prepareFaceMesh(source: HTMLCanvasElement, landmarks: MeshPoint[]): TrackedFace {
  const points = landmarks.map((point) => ({ x: point.x, y: point.y }));
  const anchors = points.length;
  const oval = FACE_OVAL.map((index) => points[index]).filter(Boolean);
  const cols = 8;
  const rows = 10;
  for (let y = 0; y <= rows; y += 1) {
    for (let x = 0; x <= cols; x += 1) {
      const point = { x: (source.width * x) / cols, y: (source.height * y) / rows };
      if (contains(oval, point.x, point.y)) continue;
      if (points.some((other) => (other.x - point.x) ** 2 + (other.y - point.y) ** 2 < 36)) continue;
      points.push(point);
    }
  }
  for (const point of [
    { x: 0, y: 0 },
    { x: source.width - 1, y: 0 },
    { x: 0, y: source.height - 1 },
    { x: source.width - 1, y: source.height - 1 },
  ]) {
    if (points.some((other) => (other.x - point.x) ** 2 + (other.y - point.y) ** 2 < 4)) continue;
    points.push(point);
  }
  return { source, points, triangles: triangulate(points), anchors };
}

export function renderLocalFace(tracked: TrackedFace, selection: FaceSelection, grooming?: GroomingDraw) {
  const moved = displace(tracked.points.map((point) => ({ ...point })), selection, tracked.anchors);
  const shaped = selection.eyebrows !== "original" || selection.eyes !== "original" || selection.nose !== "original" || selection.chin !== "original";
  const canvas = shaped ? warp(tracked.source, tracked.points, moved, tracked.triangles) : cloneCanvas(tracked.source);
  if (selection.eyebrows !== "original") paintBrows(canvas, moved, selection.eyebrows);
  if (selection.eyes === "brighter") brightenEyes(canvas, moved);
  const smoothed = selection.retouch === "original" ? null : smoothSkin(canvas, moved, selection.retouch);
  const draw = grooming ?? { color: "auto" as const, hairImage: null, beardImage: null };
  paintGrooming(canvas, moved, selection.hair, selection.beard, draw);
  if (smoothed) paintGrooming(smoothed, moved, selection.hair, selection.beard, draw);
  return { canvas, smoothed };
}

function displace(points: MeshPoint[], selection: FaceSelection, limit: number) {
  const faceWidth = distance(points[234], points[454]) || 180;
  const faceHeight = distance(points[10], points[152]) || 220;
  blend(points, browHandles(points, selection.eyebrows, faceWidth), faceWidth * 0.18, limit);
  blend(points, eyeHandles(points, selection.eyes, faceHeight), faceWidth * 0.14, limit);
  blend(points, noseHandles(points, selection.nose, faceHeight), faceWidth * 0.16, limit);
  blend(points, jawHandles(points, selection.chin, faceHeight, faceWidth), faceWidth * 0.24, limit);
  return points;
}

function blend(points: MeshPoint[], handles: Array<{ index: number; dx: number; dy: number }>, radius: number, limit: number) {
  if (!handles.length || radius <= 0) return;
  const dx = new Float64Array(limit);
  const dy = new Float64Array(limit);
  for (let index = 0; index < limit; index += 1) {
    const point = points[index];
    if (!point) continue;
    let weightX = 0;
    let weightY = 0;
    let weight = 0;
    for (const handle of handles) {
      const origin = points[handle.index];
      if (!origin) continue;
      const gap = Math.hypot(point.x - origin.x, point.y - origin.y);
      if (gap > radius) continue;
      const influence = Math.cos((gap / radius) * Math.PI * 0.5) ** 2;
      weightX += handle.dx * influence;
      weightY += handle.dy * influence;
      weight += influence;
    }
    if (weight > 0) {
      dx[index] = weightX / weight;
      dy[index] = weightY / weight;
    }
  }
  for (let index = 0; index < limit; index += 1) {
    if (!dx[index] && !dy[index]) continue;
    points[index] = { x: points[index].x + dx[index], y: points[index].y + dy[index] };
  }
}

function browHandles(points: MeshPoint[], mode: BrowId, faceWidth: number) {
  if (mode !== "high-arched" && mode !== "thick-straight") return [];
  const handles: Array<{ index: number; dx: number; dy: number }> = [];
  for (const spine of [RIGHT_SPINE, LEFT_SPINE, RIGHT_LOWER, LEFT_LOWER]) {
    const start = points[spine[0]];
    const end = points[spine[spine.length - 1]];
    spine.forEach((id, index) => {
      const point = points[id];
      if (!point || !start || !end) return;
      const weight = Math.sin((Math.PI * index) / Math.max(1, spine.length - 1));
      if (mode === "high-arched") {
        handles.push(capped(id, 0, -faceWidth * 0.08 * weight, faceWidth * 0.09));
        return;
      }
      const chord = project(point, start, end);
      handles.push(capped(id, (chord.x - point.x) * 0.85 * weight, (chord.y - point.y) * 0.85 * weight, faceWidth * 0.07));
    });
  }
  return handles;
}

function eyeHandles(points: MeshPoint[], mode: EyeId, faceHeight: number) {
  if (mode === "original") return [];
  const handles: Array<{ index: number; dx: number; dy: number }> = [];
  const rings = [
    { ring: RIGHT_EYE, upper: RIGHT_UPPER, outer: 33, iris: RIGHT_IRIS },
    { ring: LEFT_EYE, upper: LEFT_UPPER, outer: 263, iris: LEFT_IRIS },
  ];
  for (const eye of rings) {
    const center = centroid(eye.ring.map((id) => points[id]).filter(Boolean));
    if (mode === "brighter") {
      for (const id of [...eye.ring, ...eye.iris]) {
        const point = points[id];
        if (!point) continue;
        handles.push(capped(id, (point.x - center.x) * 0.32, (point.y - center.y) * 0.28, faceHeight * 0.06));
      }
    } else if (mode === "almond-lift") {
      handles.push(capped(eye.outer, 0, -faceHeight * 0.04, faceHeight * 0.05));
      for (const id of eye.upper.slice(0, 3)) handles.push(capped(id, 0, -faceHeight * 0.022, faceHeight * 0.03));
    } else {
      for (const id of eye.upper) {
        const point = points[id];
        if (!point) continue;
        handles.push(capped(id, 0, (center.y - point.y) * 0.35, faceHeight * 0.035));
      }
    }
  }
  return handles;
}

function noseHandles(points: MeshPoint[], mode: NoseId, faceHeight: number) {
  if (mode === "original" || !points[4]) return [];
  const center = points[4].x;
  const cap = faceHeight * 0.05;
  if (mode === "slimmer-bridge") {
    return [...BRIDGE, ...NOSE_LEFT, ...NOSE_RIGHT].map((id) => {
      const point = points[id];
      const amount = BRIDGE.includes(id) ? 0.46 : 0.34;
      return point ? capped(id, (center - point.x) * amount, 0, cap) : capped(id, 0, 0, cap);
    });
  }
  if (mode === "lifted-tip") {
    return [
      ...TIP.map((id) => capped(id, 0, -faceHeight * 0.05, cap)),
      capped(5, 0, -faceHeight * 0.02, cap),
    ];
  }
  return [...NOSE_LEFT, ...NOSE_RIGHT].map((id) => {
    const point = points[id];
    return point ? capped(id, (point.x - center) * 0.18, faceHeight * 0.01, cap) : capped(id, 0, 0, cap);
  });
}

function jawHandles(points: MeshPoint[], mode: ChinId, faceHeight: number, faceWidth: number) {
  if (mode === "original" || !points[152]) return [];
  const mid = points[152].x;
  const cap = faceWidth * 0.075;
  const handles = [capped(152, 0, mode === "lifted-chin" ? -faceHeight * 0.09 : mode === "sharper-vline" ? -faceHeight * 0.06 : 0, cap)];
  for (const chain of [LEFT_JAW, RIGHT_JAW]) {
    chain.forEach((id, index) => {
      const point = points[id];
      if (!point) return;
      const toward = mid - point.x;
      const falloff = 1 - index / chain.length;
      if (mode === "sharper-vline") handles.push(capped(id, toward * (0.1 + falloff * 0.12), -faceHeight * 0.04 * falloff, cap));
      else if (mode === "stronger-jaw") handles.push(capped(id, -toward * (0.08 + (1 - falloff) * 0.12), 0, cap));
      else handles.push(capped(id, toward * 0.07 * falloff, -faceHeight * 0.065 * falloff, cap));
    });
  }
  return handles;
}

function capped(index: number, dx: number, dy: number, limit: number) {
  const length = Math.hypot(dx, dy);
  if (length <= limit || length === 0) return { index, dx, dy };
  const scale = limit / length;
  return { index, dx: dx * scale, dy: dy * scale };
}

function warp(source: HTMLCanvasElement, from: MeshPoint[], to: MeshPoint[], triangles: Triangle[]) {
  const canvas = cloneCanvas(source);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  const width = canvas.width;
  const height = canvas.height;
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = image.data;
  const output = new Uint8ClampedArray(pixels);
  for (const [a, b, c] of triangles) {
    const s0 = from[a];
    const s1 = from[b];
    const s2 = from[c];
    const d0 = to[a];
    const d1 = to[b];
    const d2 = to[c];
    if (!s0 || !s1 || !s2 || !d0 || !d1 || !d2) continue;
    const shift = distance(s0, d0) + distance(s1, d1) + distance(s2, d2);
    if (shift < 0.35) continue;
    if (Math.max(distance(d0, d1), distance(d1, d2), distance(d2, d0)) > Math.min(width, height) * 0.34) continue;
    rasterTriangle(pixels, output, width, height, s0, s1, s2, d0, d1, d2);
  }
  image.data.set(output);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function rasterTriangle(
  source: Uint8ClampedArray,
  output: Uint8ClampedArray,
  width: number,
  height: number,
  s0: MeshPoint,
  s1: MeshPoint,
  s2: MeshPoint,
  d0: MeshPoint,
  d1: MeshPoint,
  d2: MeshPoint,
) {
  const minX = Math.max(0, Math.floor(Math.min(d0.x, d1.x, d2.x)));
  const maxX = Math.min(width - 1, Math.ceil(Math.max(d0.x, d1.x, d2.x)));
  const minY = Math.max(0, Math.floor(Math.min(d0.y, d1.y, d2.y)));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(d0.y, d1.y, d2.y)));
  const denom = (d1.y - d2.y) * (d0.x - d2.x) + (d2.x - d1.x) * (d0.y - d2.y);
  if (Math.abs(denom) < 0.5) return;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const w0 = ((d1.y - d2.y) * (x - d2.x) + (d2.x - d1.x) * (y - d2.y)) / denom;
      const w1 = ((d2.y - d0.y) * (x - d2.x) + (d0.x - d2.x) * (y - d2.y)) / denom;
      const w2 = 1 - w0 - w1;
      if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
      const sx = w0 * s0.x + w1 * s1.x + w2 * s2.x;
      const sy = w0 * s0.y + w1 * s1.y + w2 * s2.y;
      const index = (y * width + x) * 4;
      const color = bilinear(source, width, height, sx, sy);
      output[index] = color[0];
      output[index + 1] = color[1];
      output[index + 2] = color[2];
      output[index + 3] = color[3];
    }
  }
}

function bilinear(source: Uint8ClampedArray, width: number, height: number, x: number, y: number) {
  const x0 = Math.max(0, Math.min(width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(y)));
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = Math.min(1, Math.max(0, x - x0));
  const ty = Math.min(1, Math.max(0, y - y0));
  const i00 = (y0 * width + x0) * 4;
  const i10 = (y0 * width + x1) * 4;
  const i01 = (y1 * width + x0) * 4;
  const i11 = (y1 * width + x1) * 4;
  const color = [0, 0, 0, 0];
  for (let channel = 0; channel < 4; channel += 1) {
    const top = source[i00 + channel] * (1 - tx) + source[i10 + channel] * tx;
    const bottom = source[i01 + channel] * (1 - tx) + source[i11 + channel] * tx;
    color[channel] = top * (1 - ty) + bottom * ty;
  }
  return color;
}

function paintBrows(canvas: HTMLCanvasElement, points: MeshPoint[], mode: BrowId) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const faceWidth = distance(points[234], points[454]) || 180;
  for (const spine of [RIGHT_SPINE, LEFT_SPINE]) {
    const path = spine.map((id) => points[id]).filter(Boolean);
    if (path.length < 3) continue;
    if (mode === "thick-straight") strokeBrows(ctx, path, faceWidth * 0.034);
    else if (mode === "thin-90s") featherBrows(ctx, path, faceWidth * 0.03, 0.72);
    else if (mode === "soft-feathered") featherBrows(ctx, path, faceWidth * 0.028, 0.38);
    else if (mode === "bleached") tintBrows(ctx, path, faceWidth * 0.026);
    else if (mode === "high-arched") strokeBrows(ctx, path, faceWidth * 0.02);
  }
}

function strokeBrows(ctx: CanvasRenderingContext2D, spine: MeshPoint[], width: number) {
  const data = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  trace(ctx, ribbon(spine, width));
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1, width * 0.18);
  for (let step = 0; step < spine.length - 1; step += 1) {
    const from = spine[step];
    const to = spine[step + 1];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const color = sample(data, ctx.canvas.width, (from.x + to.x) / 2, (from.y + to.y) / 2);
    ctx.strokeStyle = `rgba(${Math.round(color[0] * 0.45)}, ${Math.round(color[1] * 0.32)}, ${Math.round(color[2] * 0.24)}, 0.55)`;
    for (let strand = -2; strand <= 2; strand += 1) {
      const offset = strand * width * 0.16;
      const nx = Math.cos(angle + Math.PI / 2) * offset;
      const ny = Math.sin(angle + Math.PI / 2) * offset;
      ctx.beginPath();
      ctx.moveTo(from.x + nx, from.y + ny);
      ctx.lineTo(to.x + nx + Math.cos(angle) * 1.5, to.y + ny + Math.sin(angle) * 1.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function featherBrows(ctx: CanvasRenderingContext2D, spine: MeshPoint[], width: number, strength: number) {
  const band = ribbon(spine, width);
  const bounds = clipBox(box(band), ctx.canvas.width, ctx.canvas.height);
  const image = ctx.getImageData(bounds.x, bounds.y, bounds.w, bounds.h);
  const skin = skinBeside(ctx, spine, width);
  const pixels = image.data;
  for (let y = 0; y < bounds.h; y += 1) {
    for (let x = 0; x < bounds.w; x += 1) {
      const px = bounds.x + x;
      const py = bounds.y + y;
      if (!contains(band, px, py)) continue;
      const core = distanceToPolyline(px, py, spine) / width;
      if (core < 0.34) continue;
      const mix = Math.min(1, (core - 0.34) / 0.66) * strength;
      const index = (y * bounds.w + x) * 4;
      pixels[index] = pixels[index] * (1 - mix) + skin[0] * mix;
      pixels[index + 1] = pixels[index + 1] * (1 - mix) + skin[1] * mix;
      pixels[index + 2] = pixels[index + 2] * (1 - mix) + skin[2] * mix;
    }
  }
  ctx.putImageData(image, bounds.x, bounds.y);
}

function tintBrows(ctx: CanvasRenderingContext2D, spine: MeshPoint[], width: number) {
  const band = ribbon(spine, width);
  const bounds = clipBox(box(band), ctx.canvas.width, ctx.canvas.height);
  const image = ctx.getImageData(bounds.x, bounds.y, bounds.w, bounds.h);
  const pixels = image.data;
  for (let y = 0; y < bounds.h; y += 1) {
    for (let x = 0; x < bounds.w; x += 1) {
      if (!contains(band, bounds.x + x, bounds.y + y)) continue;
      const index = (y * bounds.w + x) * 4;
      pixels[index] = pixels[index] * 0.4 + 236 * 0.6;
      pixels[index + 1] = pixels[index + 1] * 0.4 + 214 * 0.6;
      pixels[index + 2] = pixels[index + 2] * 0.4 + 176 * 0.6;
    }
  }
  ctx.putImageData(image, bounds.x, bounds.y);
}

function brightenEyes(canvas: HTMLCanvasElement, points: MeshPoint[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  for (const ring of [RIGHT_EYE, LEFT_EYE]) {
    const center = centroid(ring.map((id) => points[id]));
    const radius = distance(points[ring[0]], points[ring[8] ?? ring[0]]) * 0.55;
    const glow = ctx.createRadialGradient(center.x, center.y, radius * 0.1, center.x, center.y, radius);
    glow.addColorStop(0, "rgba(255,255,255,0.38)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function smoothSkin(canvas: HTMLCanvasElement, points: MeshPoint[], mode: RetouchId) {
  const copy = cloneCanvas(canvas);
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) return copy;
  const width = copy.width;
  const height = copy.height;
  const mask = skinMask(width, height, points);
  const source = ctx.getImageData(0, 0, width, height);
  const radius = mode === "clear-blemishes" ? 7 : mode === "studio-glow" ? 3 : 5;
  const blurred = boxBlur(source.data, width, height, radius);
  const keep = mode === "clear-blemishes" ? 0.12 : mode === "studio-glow" ? 0.42 : 0.22;
  const lift = mode === "studio-glow" ? 14 : mode === "clear-blemishes" ? 6 : 2;
  const output = source.data;
  for (let i = 0; i < output.length; i += 4) {
    const amount = mask[i / 4] / 255;
    if (amount <= 0) continue;
    const blend = (1 - keep) * amount;
    output[i] = clampByte(output[i] * (1 - blend) + blurred[i] * blend + lift * amount);
    output[i + 1] = clampByte(output[i + 1] * (1 - blend) + blurred[i + 1] * blend + lift * 0.85 * amount);
    output[i + 2] = clampByte(output[i + 2] * (1 - blend) + blurred[i + 2] * blend + lift * 0.7 * amount);
  }
  ctx.putImageData(source, 0, 0);
  return copy;
}

function skinMask(width: number, height: number, points: MeshPoint[]) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const mask = new Uint8Array(width * height);
  if (!ctx) return mask;
  ctx.fillStyle = "#fff";
  trace(ctx, FACE_OVAL.map((id) => points[id]).filter(Boolean));
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  cut(ctx, points, RIGHT_EYE, 1.28);
  cut(ctx, points, LEFT_EYE, 1.28);
  cut(ctx, points, ribbon(RIGHT_SPINE.map((id) => points[id]).filter(Boolean), distance(points[234], points[454]) * 0.04 || 12), 1);
  cut(ctx, points, ribbon(LEFT_SPINE.map((id) => points[id]).filter(Boolean), distance(points[234], points[454]) * 0.04 || 12), 1);
  cut(ctx, points, NOSTRILS, 1.5);
  cut(ctx, points, LIPS, 1.18);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  for (let i = 0; i < mask.length; i += 1) mask[i] = pixels[i * 4 + 3];
  return mask;
}

function cut(ctx: CanvasRenderingContext2D, points: MeshPoint[], idsOrPoints: number[] | MeshPoint[], scale: number) {
  const polygon = Array.isArray(idsOrPoints) && typeof idsOrPoints[0] === "number"
    ? (idsOrPoints as number[]).map((id) => points[id]).filter(Boolean)
    : (idsOrPoints as MeshPoint[]);
  if (polygon.length < 3) return;
  const center = centroid(polygon);
  trace(ctx, polygon.map((point) => ({ x: center.x + (point.x - center.x) * scale, y: center.y + (point.y - center.y) * scale })));
  ctx.fill();
}

function boxBlur(pixels: Uint8ClampedArray, width: number, height: number, radius: number) {
  const input = Float32Array.from(pixels);
  const horizontal = new Float32Array(input.length);
  const output = new Float32Array(input.length);
  const r = Math.max(1, radius);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let offset = -r; offset <= r; offset += 1) {
        const sampleX = Math.min(width - 1, Math.max(0, x + offset));
        const index = (y * width + sampleX) * 4;
        red += input[index];
        green += input[index + 1];
        blue += input[index + 2];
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
      for (let offset = -r; offset <= r; offset += 1) {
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

function ribbon(spine: MeshPoint[], width: number) {
  const upper: MeshPoint[] = [];
  const lower: MeshPoint[] = [];
  for (let index = 0; index < spine.length; index += 1) {
    const prev = spine[Math.max(0, index - 1)];
    const next = spine[Math.min(spine.length - 1, index + 1)];
    const length = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
    const nx = -(next.y - prev.y) / length;
    const ny = (next.x - prev.x) / length;
    upper.push({ x: spine[index].x + nx * width, y: spine[index].y + ny * width });
    lower.push({ x: spine[index].x - nx * width, y: spine[index].y - ny * width });
  }
  return upper.concat(lower.reverse());
}

function skinBeside(ctx: CanvasRenderingContext2D, spine: MeshPoint[], width: number) {
  const mid = spine[Math.floor(spine.length / 2)];
  const prev = spine[0];
  const next = spine[spine.length - 1];
  const length = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
  const nx = -(next.y - prev.y) / length;
  const ny = (next.x - prev.x) / length;
  const data = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const above = sample(data, ctx.canvas.width, mid.x + nx * width * 2.2, mid.y + ny * width * 2.2);
  const below = sample(data, ctx.canvas.width, mid.x - nx * width * 2.2, mid.y - ny * width * 2.2);
  return [(above[0] + below[0]) / 2, (above[1] + below[1]) / 2, (above[2] + below[2]) / 2];
}

function sample(data: ImageData, width: number, x: number, y: number) {
  const px = Math.min(width - 1, Math.max(0, Math.round(x)));
  const py = Math.min(data.height - 1, Math.max(0, Math.round(y)));
  const index = (py * width + px) * 4;
  return [data.data[index], data.data[index + 1], data.data[index + 2]];
}

function distanceToPolyline(x: number, y: number, spine: MeshPoint[]) {
  let best = Infinity;
  for (let index = 0; index < spine.length - 1; index += 1) {
    best = Math.min(best, distanceToSegment(x, y, spine[index], spine[index + 1]));
  }
  return best;
}

function distanceToSegment(x: number, y: number, a: MeshPoint, b: MeshPoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy || 1;
  const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / length));
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

function cloneCanvas(source: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext("2d")?.drawImage(source, 0, 0);
  return canvas;
}

function project(point: MeshPoint, a: MeshPoint, b: MeshPoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy || 1;
  const t = Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function centroid(points: MeshPoint[]) {
  const total = points.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), { x: 0, y: 0 });
  return { x: total.x / points.length, y: total.y / points.length };
}

function distance(a?: MeshPoint, b?: MeshPoint) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function trace(ctx: CanvasRenderingContext2D, polygon: MeshPoint[]) {
  ctx.beginPath();
  polygon.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
  ctx.closePath();
}

function clipBox(bounds: { x: number; y: number; w: number; h: number }, width: number, height: number) {
  const x = Math.min(width - 1, Math.max(0, bounds.x));
  const y = Math.min(height - 1, Math.max(0, bounds.y));
  const right = Math.min(width, bounds.x + bounds.w);
  const bottom = Math.min(height, bounds.y + bounds.h);
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) };
}

function box(polygon: MeshPoint[]) {
  const xs = polygon.map((point) => point.x);
  const ys = polygon.map((point) => point.y);
  const x = Math.max(0, Math.floor(Math.min(...xs)));
  const y = Math.max(0, Math.floor(Math.min(...ys)));
  const right = Math.min(10_000, Math.ceil(Math.max(...xs)));
  const bottom = Math.min(10_000, Math.ceil(Math.max(...ys)));
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) };
}

function contains(polygon: MeshPoint[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const hit = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-6) + a.x;
    if (hit) inside = !inside;
  }
  return inside;
}

function clampByte(value: number) {
  return Math.max(0, Math.min(255, value));
}
