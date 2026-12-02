import { pinFallback } from "@/lib/pinterest";

export async function downloadLookCard(input: {
  topSrc?: string;
  bottomSrc?: string;
  shoeSrc?: string;
  topName: string;
  bottomName: string;
  shoeName: string;
  score: number;
  headline: string;
  critique: string;
  cutout: boolean;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1200;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 900, 1200);
  context.fillStyle = "#000000";
  context.font = "700 46px Tahoma, sans-serif";
  context.fillText("LOOKBOOK", 48, 72);
  context.font = "16px Tahoma, sans-serif";
  context.fillText(`${input.topName}  /  ${input.bottomName}`, 48, 108);
  if (input.shoeName) context.fillText(input.shoeName, 48, 132);

  await drawPiece(context, input.bottomSrc, 230, 420, 440, 380, input.cutout, false);
  await drawPiece(context, input.topSrc, 190, 170, 520, 380, input.cutout, false);
  await drawPiece(context, input.shoeSrc, 280, 820, 340, 180, input.cutout, true);

  context.fillStyle = "#000000";
  context.fillRect(48, 1030, 804, 2);
  context.font = "700 22px Tahoma, sans-serif";
  context.fillText(input.headline || "NOT YET JUDGED", 48, 1072);
  context.font = "16px Tahoma, sans-serif";
  context.fillText(input.score ? `SCORE ${input.score} / 10` : "CLOTHES AND SHOES", 48, 1098);
  wrapText(context, input.critique || "Save this pairing, then judge it for a red-carpet note.", 48, 1128, 804, 22);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "red-carpet-look.png";
  link.click();
}

async function drawPiece(
  context: CanvasRenderingContext2D,
  src: string | undefined,
  x: number,
  y: number,
  width: number,
  height: number,
  cutout: boolean,
  loose: boolean,
) {
  if (!src) return;
  const image = await loadImage(src);
  if (!image) return;
  if (!cutout) {
    context.save();
    context.globalCompositeOperation = "multiply";
    contain(context, image, x, y, width, height);
    context.restore();
    return;
  }
  const cut = document.createElement("canvas");
  const scale = Math.min(1, 700 / Math.max(image.width, image.height));
  cut.width = Math.max(1, Math.round(image.width * scale));
  cut.height = Math.max(1, Math.round(image.height * scale));
  const local = cut.getContext("2d", { willReadFrequently: true });
  if (!local) return;
  local.drawImage(image, 0, 0, cut.width, cut.height);
  clearBackdrop(cut, loose);
  contain(context, cut, x, y, width, height);
}

function contain(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  context.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  const candidates = [src, pinFallback(src)].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    try {
      const response = await fetch(`/api/garment-image?url=${encodeURIComponent(candidate)}`);
      if (!response.ok) continue;
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      const image = new Image();
      const url = URL.createObjectURL(blob);
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject();
        image.src = url;
      });
      bitmap.close();
      return image;
    } catch {
      continue;
    }
  }
  return null;
}

function clearBackdrop(canvas: HTMLCanvasElement, loose: boolean) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;
  const { width, height } = canvas;
  const frame = context.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const corners = [4, (width - 2) * 4, ((height - 2) * width + 1) * 4, ((height - 1) * width - 2) * 4];
  let red = 0;
  let green = 0;
  let blue = 0;
  for (const index of corners) {
    red += pixels[index] ?? 0;
    green += pixels[index + 1] ?? 0;
    blue += pixels[index + 2] ?? 0;
  }
  red /= corners.length;
  green /= corners.length;
  blue /= corners.length;
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const pixel = y * width + x;
    if (seen[pixel]) return;
    seen[pixel] = 1;
    const offset = pixel * 4;
    const dr = (pixels[offset] ?? 0) - red;
    const dg = (pixels[offset + 1] ?? 0) - green;
    const db = (pixels[offset + 2] ?? 0) - blue;
    const max = Math.max(pixels[offset] ?? 0, pixels[offset + 1] ?? 0, pixels[offset + 2] ?? 0);
    const min = Math.min(pixels[offset] ?? 0, pixels[offset + 1] ?? 0, pixels[offset + 2] ?? 0);
    const flatLight = loose && max > 210 && max - min < 18;
    if (!flatLight && dr * dr + dg * dg + db * db > 22 * 22) return;
    pixels[offset + 3] = 0;
    stack.push(pixel);
  };
  for (let x = 0; x < width; x += 1) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    visit(0, y);
    visit(width - 1, y);
  }
  while (stack.length) {
    const pixel = stack.pop() ?? 0;
    const x = pixel % width;
    const y = (pixel - x) / width;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  context.putImageData(frame, 0, 0);
}

function wrapText(context: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, line: number) {
  const words = text.split(" ");
  let row = "";
  let cursor = y;
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (context.measureText(next).width > max) {
      context.fillText(row, x, cursor);
      row = word;
      cursor += line;
      if (cursor > 1180) return;
    } else {
      row = next;
    }
  }
  context.fillText(row, x, cursor);
}
