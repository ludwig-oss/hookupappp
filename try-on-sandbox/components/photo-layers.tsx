"use client";

import { useEffect, useState } from "react";
import { WarpedPhoto } from "@/components/warped-photo";
import type { FaceFeatures } from "@/lib/features";

function useLoadedSrc(src: string | null) {
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (!src) {
      setLoaded(null);
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (!cancelled) setLoaded(src);
    };
    image.onerror = () => {
      if (!cancelled) setLoaded(null);
    };
    image.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return loaded;
}

export function StudioPhoto({
  src,
  alt,
  features,
  cover = false,
}: {
  src: string | null;
  alt: string;
  features?: FaceFeatures;
  cover?: boolean;
}) {
  const current = useLoadedSrc(src);
  const warping = Boolean(
    current &&
      features &&
      (features.eyebrows !== 0 || features.nose !== 0 || features.chin !== 0 || features.neck !== 0),
  );

  if (!current) return null;

  return (
    <div className="absolute inset-0 z-10">
      <img
        src={current}
        alt={alt}
        draggable={false}
        className={`absolute inset-0 h-full w-full object-center ${cover ? "object-cover" : "object-contain"}`}
      />
      {warping && features ? <WarpedPhoto src={current} features={features} fit={cover ? "cover" : "contain"} /> : null}
    </div>
  );
}

export function ClothingLayer({ uploadedSrc }: { uploadedSrc: string | null }) {
  const uploaded = useLoadedSrc(uploadedSrc);
  if (!uploaded) return null;
  return <img src={uploaded} alt="" draggable={false} className="pointer-events-none h-full w-full object-contain" />;
}
