"use client";

import { useEffect, useState } from "react";
import { WarpedPhoto } from "@/components/warped-photo";
import type { FaceFeatures, OutfitId } from "@/lib/features";
import { CLOTHING_FALLBACK, CLOTHING_SRC } from "@/lib/photo-sources";

function useResolvedSrc(src: string, fallback: string) {
  const [current, setCurrent] = useState(src);

  useEffect(() => {
    let cancelled = false;
    const probe = new Image();
    probe.onload = () => {
      if (!cancelled) setCurrent(src);
    };
    probe.onerror = () => {
      if (!cancelled) setCurrent(fallback);
    };
    probe.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, fallback]);

  return current;
}

export function StudioPhoto({
  src,
  fallback,
  alt,
  features,
}: {
  src: string;
  fallback: string;
  alt: string;
  features?: FaceFeatures;
}) {
  const current = useResolvedSrc(src, fallback);

  const warping = Boolean(
    features && (features.eyebrows !== 0 || features.nose !== 0 || features.chin !== 0 || features.neck !== 0),
  );

  return (
    <div className="absolute inset-0 z-10">
      <img
        src={current}
        alt={alt}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {warping && features ? <WarpedPhoto src={current} features={features} /> : null}
    </div>
  );
}

export function ClothingPhoto({ id }: { id: OutfitId }) {
  const src = useResolvedSrc(CLOTHING_SRC[id], CLOTHING_FALLBACK[id]);

  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className="pointer-events-none block h-auto w-full object-contain"
    />
  );
}
