"use client";

import { useEffect, useRef, useState } from "react";
import type { Garment } from "@/lib/types";

export function RunwayCanvas({
  top,
  bottom,
  shoe,
  bag,
  head,
  cutout,
  onCutout,
  onMiss,
}: {
  top?: Garment;
  bottom?: Garment;
  shoe?: Garment;
  bag?: Garment;
  head?: Garment;
  cutout: boolean;
  onCutout: (value: boolean) => void;
  onMiss?: (id: string) => void;
}) {
  return (
    <aside className="flex min-h-0 flex-col border-l border-black bg-white">
      <div className="flex items-center justify-between gap-2 px-2 py-2">
        <p className="text-[9px] font-semibold tracking-[0.16em]">RUNWAY LOOK</p>
        <button type="button" onClick={() => onCutout(!cutout)} className="border border-black px-1.5 py-1 text-[8px] font-semibold tracking-[0.12em]" aria-pressed={cutout}>
          {cutout ? "CUT OUT" : "MULTIPLY"}
        </button>
      </div>
      <div className="relative mx-2 mb-2 min-h-0 flex-1 bg-[#f4f1ec]">
        <Plate key={bottom?.id ?? "bottom"} garment={bottom} cutout={cutout} start={0.4} end={0.86} className="absolute bottom-[18%] left-[24%] h-[46%] w-[52%]" onMiss={onMiss} />
        <Plate key={top?.id ?? "top"} garment={top} cutout={cutout} start={0.22} end={0.58} className="absolute left-[22%] top-[6%] h-[40%] w-[56%]" onMiss={onMiss} />
        <Plate key={head?.id ?? "head"} garment={head} cutout={false} blend={false} start={0} end={1} className="absolute left-[2%] top-[4%] h-[30%] w-[28%]" onMiss={onMiss} />
        <Plate key={bag?.id ?? "bag"} garment={bag} cutout={false} blend={false} start={0} end={1} className="absolute right-[2%] top-[18%] h-[34%] w-[28%]" onMiss={onMiss} />
        <Plate key={shoe?.id ?? "shoe"} garment={shoe} cutout={false} blend={false} start={0} end={1} className="absolute bottom-[1%] left-[8%] h-[24%] w-[84%]" onMiss={onMiss} />
        {!top && !bottom && !shoe && !bag && !head ? (
          <p className="absolute inset-0 flex items-center px-3 text-center text-[10px] tracking-[0.12em]">PULL CLOTHES, SHOES, OR BAGS</p>
        ) : null}
      </div>
    </aside>
  );
}

function Plate({
  garment,
  cutout,
  blend = true,
  start,
  end,
  className,
  onMiss,
}: {
  garment?: Garment;
  cutout: boolean;
  blend?: boolean;
  start: number;
  end: number;
  className: string;
  onMiss?: (id: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const src = garment?.src ?? "";
  const missRef = useRef(onMiss);
  missRef.current = onMiss;

  useEffect(() => {
    if (!src) return;
    let gone = false;
    const run = async () => {
      setUrl(null);
      try {
        const response = await fetch(`/api/garment-image?url=${encodeURIComponent(src)}`);
        if (!response.ok) {
          if (!gone && garment) missRef.current?.(garment.id);
          return;
        }
        const bitmap = await createImageBitmap(await response.blob());
        const portrait = cutout && bitmap.height > bitmap.width * 1.3;
        const from = portrait ? start : 0;
        const to = portrait ? end : 1;
        const sliceHeight = Math.max(1, Math.round(bitmap.height * (to - from)));
        const scale = Math.min(1, 720 / bitmap.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(sliceHeight * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(bitmap, 0, bitmap.height * from, bitmap.width, sliceHeight, 0, 0, canvas.width, canvas.height);
        if (!gone) setUrl(canvas.toDataURL("image/png"));
      } catch {
        if (!gone && garment) missRef.current?.(garment.id);
        if (!gone) setUrl(null);
      }
    };
    void run();
    return () => {
      gone = true;
    };
    // src is the photo; garment is read from this render when the fetch finishes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, cutout, start, end]);

  if (!garment || !url) return null;
  return <img src={url} alt={garment.name} draggable={false} className={`${className} object-contain ${blend ? "mix-blend-multiply" : "bg-white"}`} />;
}

