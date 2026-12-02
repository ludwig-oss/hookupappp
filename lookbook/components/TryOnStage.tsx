"use client";

import { useRef, useState } from "react";
import { CutoutImage } from "@/components/CutoutImage";
import { FashionModel } from "@/components/FashionModel";
import type { Garment } from "@/lib/types";

export type Placement = { top: number; left: number; width: number };

export function parsePlacement(garment: Garment): Placement {
  return {
    top: Number.parseFloat(garment.tryOn.top),
    left: Number.parseFloat(garment.tryOn.left),
    width: Number.parseFloat(garment.tryOn.width),
  };
}

export function TryOnStage({
  top,
  bottom,
  shoe,
  modelSrc,
  placements,
  onPlacement,
  onReplaceModel,
}: {
  top?: Garment;
  bottom?: Garment;
  shoe?: Garment;
  modelSrc: string | null;
  placements: Record<string, Placement>;
  onPlacement: (id: string, placement: Placement) => void;
  onReplaceModel: (src: string) => void;
}) {
  return (
    <div className="relative flex h-full items-center justify-center px-3 py-2">
      <label className="absolute right-3 top-3 z-30 cursor-pointer bg-black px-2 py-2 text-[9px] font-semibold tracking-[0.16em] text-white">
        REPLACE MODEL
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            onReplaceModel(URL.createObjectURL(file));
          }}
        />
      </label>
      <p className="absolute left-3 top-3 z-30 text-[9px] font-medium tracking-[0.16em]">DRAG TO PLACE</p>
      <div className="relative h-full max-h-full max-w-full" style={{ aspectRatio: "9 / 16" }}>
        <FashionModel src={modelSrc} />
        {bottom ? (
          <PlacedGarment
            garment={bottom}
            box={placements[bottom.id] ?? parsePlacement(bottom)}
            onChange={(box) => onPlacement(bottom.id, box)}
          />
        ) : null}
        {top ? (
          <PlacedGarment
            garment={top}
            box={placements[top.id] ?? parsePlacement(top)}
            onChange={(box) => onPlacement(top.id, box)}
          />
        ) : null}
        {shoe ? (
          <PlacedGarment
            garment={shoe}
            box={placements[shoe.id] ?? parsePlacement(shoe)}
            onChange={(box) => onPlacement(shoe.id, box)}
          />
        ) : null}
      </div>
    </div>
  );
}

function PlacedGarment({
  garment,
  box,
  onChange,
}: {
  garment: Garment;
  box: Placement;
  onChange: (box: Placement) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const parentBox = () => frame.current?.parentElement?.getBoundingClientRect();

  return (
    <div
      ref={frame}
      className={`absolute touch-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
      style={{ top: `${box.top}%`, left: `${box.left}%`, width: `${box.width}%` }}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).dataset.scale) return;
        const bounds = parentBox();
        if (!bounds) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const origin = { x: event.clientX, y: event.clientY, top: box.top, left: box.left };
        setDragging(true);
        const move = (ev: PointerEvent) => {
          onChange({
            ...box,
            top: clamp(origin.top + ((ev.clientY - origin.y) / bounds.height) * 100, -10, 90),
            left: clamp(origin.left + ((ev.clientX - origin.x) / bounds.width) * 100, -20, 80),
          });
        };
        const up = () => {
          setDragging(false);
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }}
    >
      <CutoutImage src={garment.src} alt={garment.name} loose={garment.category !== "top" && garment.category !== "bottom"} className="h-auto w-full select-none" />
      <button
        type="button"
        data-scale="true"
        aria-label={`Scale ${garment.name}`}
        className="absolute -bottom-1 -right-1 z-10 h-3.5 w-3.5 cursor-nwse-resize bg-black"
        onPointerDown={(event) => {
          event.stopPropagation();
          const bounds = parentBox();
          if (!bounds) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const origin = { x: event.clientX, width: box.width };
          const move = (ev: PointerEvent) => {
            onChange({
              ...box,
              width: clamp(origin.width + ((ev.clientX - origin.x) / bounds.width) * 100, 12, 90),
            });
          };
          const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
          };
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", up);
        }}
      />
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
