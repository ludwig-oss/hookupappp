"use client";

import { useState } from "react";
import { CutoutImage } from "@/components/CutoutImage";
import type { Garment } from "@/lib/types";

export function RunwayCanvas({
  top,
  bottom,
  shoe,
  bag,
  cutout,
  onCutout,
}: {
  top?: Garment;
  bottom?: Garment;
  shoe?: Garment;
  bag?: Garment;
  cutout: boolean;
  onCutout: (value: boolean) => void;
}) {
  return (
    <aside className="flex min-h-0 flex-col border-l border-black bg-white">
      <div className="flex items-center justify-between gap-2 px-2 py-2">
        <p className="text-[9px] font-semibold tracking-[0.16em]">RUNWAY LOOK</p>
        <button type="button" onClick={() => onCutout(!cutout)} className="border border-black px-1.5 py-1 text-[8px] font-semibold tracking-[0.12em]" aria-pressed={cutout}>
          {cutout ? "CUT OUT" : "MULTIPLY"}
        </button>
      </div>
      <div className="relative mx-2 mb-2 min-h-0 flex-1 bg-white">
        <Layer key={bottom?.id ?? "bottom"} garment={bottom} cutout={cutout} loose className="absolute bottom-[18%] left-[18%] w-[64%]" />
        <Layer key={top?.id ?? "top"} garment={top} cutout={cutout} loose className="absolute top-[8%] left-[12%] w-[76%]" />
        <Layer key={shoe?.id ?? "shoe"} garment={shoe} cutout={cutout} loose className="absolute bottom-[2%] left-[22%] w-[56%]" />
        <Layer key={bag?.id ?? "bag"} garment={bag} cutout={cutout} loose className="absolute right-[4%] top-[28%] w-[28%]" />
        {!top && !bottom && !shoe && !bag ? (
          <p className="absolute inset-0 flex items-center px-3 text-center text-[10px] tracking-[0.12em]">PULL CLOTHES, SHOES, OR BAGS</p>
        ) : null}
      </div>
    </aside>
  );
}

function Layer({
  garment,
  cutout,
  className,
  loose = false,
}: {
  garment?: Garment;
  cutout: boolean;
  className: string;
  loose?: boolean;
}) {
  const [fallback, setFallback] = useState(false);
  if (!garment) return null;
  const shown = fallback && garment.src.includes("/originals/") ? garment.src.replace("/originals/", "/736x/") : garment.src;
  if (cutout) {
    return <CutoutImage key={shown} src={shown} alt={garment.name} loose={loose} className={`${className} h-auto object-contain`} />;
  }
  return (
    <img
      key={shown}
      src={shown.startsWith("http") ? `/api/garment-image?url=${encodeURIComponent(shown)}` : shown}
      alt={garment.name}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFallback(true)}
      className={`${className} h-auto object-contain mix-blend-multiply`}
    />
  );
}
