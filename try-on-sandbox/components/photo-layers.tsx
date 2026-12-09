"use client";

import { useEffect, useState } from "react";
import { WarpedPhoto } from "@/components/warped-photo";
import type { FaceFeatures, OutfitId } from "@/lib/features";
import { CLOTHING_SRC } from "@/lib/photo-sources";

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
}: {
  src: string | null;
  alt: string;
  features?: FaceFeatures;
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
      <img src={current} alt={alt} draggable={false} className="absolute inset-0 h-full w-full object-contain" />
      {warping && features ? <WarpedPhoto src={current} features={features} /> : null}
    </div>
  );
}

export function GarmentOutline({ id }: { id: OutfitId }) {
  const stroke = {
    fill: "none",
    stroke: "#173138",
    strokeOpacity: 0.55,
    strokeWidth: 1.6,
    strokeDasharray: "5 4",
    strokeLinejoin: "round" as const,
  };

  return (
    <svg viewBox="0 0 120 180" className="h-full w-full" aria-hidden>
      {id === "dress" ? <path d="M46 8 H74 L84 34 C98 58 110 96 112 172 H8 C10 96 22 58 36 34 Z" {...stroke} /> : null}
      {id === "jeans" ? (
        <path d="M30 10 H90 V28 L84 172 H64 L58 46 H62 L56 172 H36 L30 28 Z" {...stroke} />
      ) : null}
      {id === "top" ? <path d="M24 36 C42 14 78 14 96 36 L114 62 L98 76 L92 118 H28 L22 76 L6 62 Z" {...stroke} /> : null}
    </svg>
  );
}

export function ClothingLayer({ id, uploadedSrc }: { id: OutfitId; uploadedSrc: string | null }) {
  const uploaded = useLoadedSrc(uploadedSrc);
  const local = useLoadedSrc(uploadedSrc ? null : CLOTHING_SRC[id]);
  const src = uploaded ?? local;

  if (!src) return <GarmentOutline id={id} />;

  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className="pointer-events-none h-full w-full object-contain object-top"
    />
  );
}
