"use client";

import { useEffect, useRef, useState } from "react";
import type { Garment } from "@/lib/types";

export function CarouselRow({
  label,
  items,
  selectedId,
  emptyLabel,
  onSelect,
  onAdd,
  onBroken,
  spinning = false,
  compact = false,
}: {
  label: string;
  items: Garment[];
  selectedId: string;
  emptyLabel: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onBroken?: (id: string) => void;
  spinning?: boolean;
  compact?: boolean;
}) {
  const index = Math.max(0, items.findIndex((item) => item.id === selectedId));
  const garment = items[index];
  const [playing, setPlaying] = useState(true);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!playing || spinning || items.length < 2) return;
    const timer = window.setInterval(() => {
      const current = Math.max(0, items.findIndex((item) => item.id === selectedId));
      const next = items[(current + 1) % items.length];
      if (next) onSelectRef.current(next.id);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [playing, spinning, items, selectedId]);

  if (!garment) {
    return (
      <section className="flex min-h-36 flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="font-medium">{emptyLabel}</p>
        <button type="button" onClick={onAdd} className="font-medium text-match underline underline-offset-4">
          FETCH NEW DESIGNER DROP
        </button>
      </section>
    );
  }

  const step = (direction: -1 | 1) => {
    const next = items[(index + direction + items.length) % items.length];
    if (next) onSelect(next.id);
  };

  return (
    <section className={`grid grid-cols-[40px_minmax(0,1fr)_40px] items-center ${spinning ? "slot-spin" : ""}`} aria-label={label}>
      <button
        type="button"
        aria-label={`Previous ${label}`}
        onClick={() => step(-1)}
        className="h-full font-medium leading-none"
      >
        {"<"}
      </button>
      <GarmentSlide
        key={garment.id}
        garment={garment}
        count={items.length}
        index={index}
        label={label}
        playing={playing}
        onPlaying={setPlaying}
        onBroken={() => onBroken?.(garment.id)}
        compact={compact}
      />
      <button
        type="button"
        aria-label={`Next ${label}`}
        onClick={() => step(1)}
        className="h-full font-medium leading-none"
      >
        {">"}
      </button>
    </section>
  );
}

function GarmentSlide({
  garment,
  count,
  index,
  label,
  playing,
  onPlaying,
  onBroken,
  compact = false,
}: {
  garment: Garment;
  count: number;
  index: number;
  label: string;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
  onBroken?: () => void;
  compact?: boolean;
}) {
  const [broken, setBroken] = useState(false);

  return (
    <div className="text-center">
      <div className="flex items-center justify-center gap-2">
        <p className="font-medium text-neutral-500">{label}</p>
        <button
          type="button"
          aria-pressed={playing}
          onClick={() => onPlaying(!playing)}
          className="border border-black px-3 py-2 font-medium"
        >
          {playing ? "PAUSE" : "PLAY"}
        </button>
      </div>
      {broken ? (
        <div className="mx-auto flex h-[24vh] max-h-56 min-h-28 items-center justify-center px-4">
          THIS IMAGE DID NOT LOAD
        </div>
      ) : (
        <img
          key={garment.src}
          src={garment.src.startsWith("http") ? `/api/garment-image?url=${encodeURIComponent(garment.src)}` : garment.src}
          alt={garment.name}
          draggable={false}
          onError={() => {
            setBroken(true);
            onBroken?.();
          }}
          referrerPolicy="no-referrer"
          className={`mx-auto w-auto max-w-full object-contain ${compact ? "h-[16vh] max-h-36 min-h-20" : "h-[24vh] max-h-56 min-h-28"}`}
        />
      )}
      <p className="mt-3">
        <span className="inline-block bg-match px-2 py-1 font-medium text-white">{garment.designer.toUpperCase()}</span>
      </p>
      <p className="type-title mt-2 font-semibold">{garment.name.toUpperCase()}</p>
      <p className="mt-1 text-neutral-500">
        {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
      </p>
    </div>
  );
}
