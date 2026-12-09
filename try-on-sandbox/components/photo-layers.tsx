"use client";

import { useEffect, useState } from "react";
import { WarpedPhoto } from "@/components/warped-photo";
import type { FaceFeatures } from "@/lib/features";
import type { LayerId } from "@/lib/wardrobe";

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
        className={`absolute inset-0 h-full w-full ${cover ? "object-cover" : "object-contain"}`}
      />
      {warping && features ? <WarpedPhoto src={current} features={features} fit={cover ? "cover" : "contain"} /> : null}
    </div>
  );
}

const stroke = {
  fill: "none",
  stroke: "#1F1A1D",
  strokeOpacity: 0.45,
  strokeWidth: 1.6,
  strokeDasharray: "5 4",
  strokeLinejoin: "round" as const,
};

export function GarmentOutline({ layer, variantKey }: { layer: LayerId; variantKey: string }) {
  return (
    <svg viewBox="0 0 120 180" className="h-full w-full" aria-hidden>
      {layer === "hat" ? (
        <path
          d={variantKey === "beanie" ? "M28 78 C28 40 92 40 92 78 H28 Z" : "M24 70 C30 36 90 36 96 70 H108 L104 86 H16 L12 70 Z"}
          {...stroke}
        />
      ) : null}
      {layer === "glasses" ? (
        <path
          d={
            variantKey === "sun"
              ? "M8 78 H52 V108 H8 Z M68 78 H112 V108 H68 Z M52 90 H68"
              : "M14 74 H50 V104 H14 Z M70 74 H106 V104 H70 Z M50 88 H70"
          }
          {...stroke}
        />
      ) : null}
      {layer === "earrings" ? (
        <path
          d={variantKey === "hoops" ? "M28 70 A16 16 0 1 0 28 118 A16 16 0 1 0 28 70 M92 70 A16 16 0 1 0 92 118 A16 16 0 1 0 92 70" : "M34 72 V118 M86 72 V118"}
          {...stroke}
        />
      ) : null}
      {layer === "top" ? <path d="M24 36 C42 14 78 14 96 36 L114 62 L98 76 L92 118 H28 L22 76 L6 62 Z" {...stroke} /> : null}
      {layer === "bottoms" ? (
        variantKey === "shorts" ? (
          <path d="M30 18 H90 V40 L96 92 H68 L60 48 H60 L52 92 H24 L30 40 Z" {...stroke} />
        ) : (
          <path d="M30 10 H90 V28 L84 172 H64 L58 46 H62 L56 172 H36 L30 28 Z" {...stroke} />
        )
      ) : null}
      {layer === "dress" ? (
        <path
          d={
            variantKey === "gown"
              ? "M46 8 H74 L86 36 C104 70 116 120 118 176 H2 C4 120 16 70 34 36 Z"
              : "M46 8 H74 L84 34 C98 58 110 96 112 168 H8 C10 96 22 58 36 34 Z"
          }
          {...stroke}
        />
      ) : null}
      {layer === "gloves" ? <path d="M8 70 H40 V150 H8 Z M80 70 H112 V150 H80 Z" {...stroke} /> : null}
      {layer === "bag" ? (
        variantKey === "crossbody" || variantKey.includes("cross") ? (
          <path d="M18 20 L102 168 M34 48 H86 V150 H34 Z" {...stroke} />
        ) : (
          <path d="M40 48 H80 V58 H92 V150 H28 V58 H40 Z M48 48 V36 H72 V48" {...stroke} />
        )
      ) : null}
      {layer === "shoes" ? (
        <path
          d={
            variantKey === "heels"
              ? "M16 96 H70 L78 120 H24 Z M62 96 H108 L100 124 H70 Z"
              : "M18 78 H58 C70 78 74 96 62 104 H16 Z M62 78 H104 C112 90 108 108 90 108 H58 Z"
          }
          {...stroke}
        />
      ) : null}
    </svg>
  );
}

export function ClothingLayer({
  layer,
  variantKey,
  uploadedSrc,
}: {
  layer: LayerId;
  variantKey: string;
  uploadedSrc: string | null;
}) {
  const uploaded = useLoadedSrc(uploadedSrc);
  if (!uploaded) return <GarmentOutline layer={layer} variantKey={variantKey} />;
  return <img src={uploaded} alt="" draggable={false} className="pointer-events-none h-full w-full object-contain" />;
}
