import type { FaceFeatures } from "@/lib/features";

type Band = {
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
};

const pool = new Map<string, HTMLCanvasElement>();

function scratch(name: string, width: number, height: number) {
  let canvas = pool.get(name);
  if (!canvas) {
    canvas = document.createElement("canvas");
    pool.set(name, canvas);
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return canvas;
}

function drawFit(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  fit: "cover" | "contain",
) {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  ctx.clearRect(0, 0, width, height);
  if (!sourceWidth || !sourceHeight) return;
  const scale =
    fit === "cover"
      ? Math.max(width / sourceWidth, height / sourceHeight)
      : Math.min(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawBand(
  ctx: CanvasRenderingContext2D,
  base: HTMLCanvasElement,
  width: number,
  height: number,
  band: Band,
) {
  const temp = scratch("band", width, height);
  const tempCtx = temp.getContext("2d");
  if (!tempCtx) return;
  tempCtx.setTransform(1, 0, 0, 1, 0, 0);
  tempCtx.clearRect(0, 0, width, height);
  tempCtx.save();
  tempCtx.beginPath();
  tempCtx.rect(band.x, band.y, band.w, band.h);
  tempCtx.clip();
  tempCtx.translate(band.ox + band.tx, band.oy + band.ty);
  tempCtx.scale(band.sx, band.sy);
  tempCtx.translate(-band.ox, -band.oy);
  tempCtx.drawImage(base, 0, 0);
  tempCtx.restore();

  tempCtx.globalCompositeOperation = "destination-in";
  const vertical = tempCtx.createLinearGradient(0, band.y, 0, band.y + band.h);
  vertical.addColorStop(0, "rgba(0,0,0,0)");
  vertical.addColorStop(0.22, "#000");
  vertical.addColorStop(0.78, "#000");
  vertical.addColorStop(1, "rgba(0,0,0,0)");
  tempCtx.fillStyle = vertical;
  tempCtx.fillRect(band.x, band.y, band.w, band.h);

  const horizontal = tempCtx.createLinearGradient(band.x, 0, band.x + band.w, 0);
  horizontal.addColorStop(0, "rgba(0,0,0,0)");
  horizontal.addColorStop(0.16, "#000");
  horizontal.addColorStop(0.84, "#000");
  horizontal.addColorStop(1, "rgba(0,0,0,0)");
  tempCtx.fillStyle = horizontal;
  tempCtx.fillRect(band.x, band.y, band.w, band.h);
  tempCtx.globalCompositeOperation = "source-over";

  ctx.drawImage(temp, 0, 0);
}

export function paintPortrait(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  features: FaceFeatures,
  fit: "cover" | "contain" = "contain",
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  const base = scratch("base", width, height);
  const baseCtx = base.getContext("2d");
  if (!baseCtx) return;

  baseCtx.setTransform(1, 0, 0, 1, 0, 0);
  baseCtx.clearRect(0, 0, width, height);
  drawFit(baseCtx, image, width, height, fit);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(base, 0, 0);

  const bands: Band[] = [];
  if (features.eyebrows !== 0) {
    bands.push({
      x: width * 0.22,
      y: height * 0.02,
      w: width * 0.56,
      h: height * 0.06,
      ox: width * 0.5,
      oy: height * 0.07,
      sx: 1,
      sy: 1 + features.eyebrows / 190,
      tx: 0,
      ty: (-features.eyebrows / 1400) * height,
    });
  }
  if (features.nose !== 0) {
    bands.push({
      x: width * 0.36,
      y: height * 0.08,
      w: width * 0.28,
      h: height * 0.05,
      ox: width * 0.5,
      oy: height * 0.105,
      sx: 1 + features.nose / 140,
      sy: 1,
      tx: 0,
      ty: 0,
    });
  }
  if (features.chin !== 0) {
    bands.push({
      x: width * 0.3,
      y: height * 0.13,
      w: width * 0.4,
      h: height * 0.05,
      ox: width * 0.5,
      oy: height * 0.14,
      sx: 1,
      sy: 1 + features.chin / 180,
      tx: 0,
      ty: (features.chin / 1600) * height,
    });
  }
  if (features.neck !== 0) {
    bands.push({
      x: width * 0.36,
      y: height * 0.18,
      w: width * 0.28,
      h: height * 0.07,
      ox: width * 0.5,
      oy: height * 0.18,
      sx: 1,
      sy: 1 + features.neck / 120,
      tx: 0,
      ty: (features.neck / 1800) * height,
    });
  }

  for (const band of bands) drawBand(ctx, base, width, height, band);
}

export const GUIDE_BANDS = [
  { id: "eyebrows", label: "Brows", className: "left-[22%] top-[2%] h-[6%] w-[56%]" },
  { id: "nose", label: "Nose", className: "left-[36%] top-[8%] h-[5%] w-[28%]" },
  { id: "chin", label: "Chin", className: "left-[30%] top-[13%] h-[5%] w-[40%]" },
  { id: "neck", label: "Neck", className: "left-[36%] top-[18%] h-[7%] w-[28%]" },
] as const;
