"use client";

import { useEffect, useState } from "react";

export function CutoutImage({
  src,
  alt,
  className,
  loose = false,
}: {
  src: string;
  alt: string;
  className?: string;
  loose?: boolean;
}) {
  const [cut, setCut] = useState<string | null>(null);
  const proxy = src.startsWith("http") ? `/api/garment-image?url=${encodeURIComponent(src)}` : src;

  useEffect(() => {
    let gone = false;
    const run = async () => {
      setCut(null);
      try {
        const response = await fetch(`/api/garment-image?url=${encodeURIComponent(src)}`);
        if (!response.ok) return;
        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        const max = 900;
        const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        clearBackdrop(canvas, loose);
        trimToOpaque(canvas);
        const url = canvas.toDataURL("image/png");
        if (!gone) setCut(url);
      } catch {
        if (!gone) setCut(null);
      }
    };
    void run();
    return () => {
      gone = true;
    };
  }, [src, loose]);

  return (
    <img
      src={cut || proxy}
      alt={alt}
      draggable={false}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}

function clearBackdrop(canvas: HTMLCanvasElement, loose: boolean) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;
  const { width, height } = canvas;
  const frame = context.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const indexAt = (x: number, y: number) => (y * width + x) * 4;
  const corners = [indexAt(1, 1), indexAt(width - 2, 1), indexAt(1, height - 2), indexAt(width - 2, height - 2)];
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

function trimToOpaque(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;
  const { width, height } = canvas;
  const frame = context.getImageData(0, 0, width, height);
  const pixels = frame.data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((pixels[(y * width + x) * 4 + 3] ?? 0) < 16) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return;
  const cut = context.getImageData(minX, minY, maxX - minX + 1, maxY - minY + 1);
  canvas.width = cut.width;
  canvas.height = cut.height;
  context.putImageData(cut, 0, 0);
}
