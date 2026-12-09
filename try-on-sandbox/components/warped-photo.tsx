"use client";

import { useEffect, useRef, useState } from "react";
import type { FaceFeatures } from "@/lib/features";
import { GUIDE_BANDS, paintPortrait } from "@/lib/warp-photo";

export function WarpedPhoto({
  src,
  features,
  fit = "contain",
}: {
  src: string;
  features: FaceFeatures;
  fit?: "cover" | "contain";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.decoding = "async";
    if (!src.startsWith("blob:") && !src.startsWith("data:")) image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      imageRef.current = image;
      setReady((count) => count + 1);
    };
    image.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    const image = imageRef.current;
    if (!canvas || !parent || !image || !ready) return;

    const draw = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      paintPortrait(canvas, image, features, fit);
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [ready, features, src, fit]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full [clip-path:inset(0_0_75%_0)]"
      aria-hidden
    />
  );
}

export function RegionGuides({
  active,
  showAll,
}: {
  active: keyof FaceFeatures | null;
  showAll: boolean;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[15]">
      {GUIDE_BANDS.map((band) => {
        const visible = showAll || active === band.id;
        if (!visible) return null;
        return (
          <div
            key={band.id}
            className={`absolute rounded-md border border-white/80 bg-white/15 ${band.className}`}
          >
            <span className="absolute left-1 top-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-white">
              {band.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
