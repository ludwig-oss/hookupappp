"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { clamp, type Placement } from "@/lib/features";
import type { PiercingItem } from "@/lib/piercings";

export function PiercingLayers({
  items,
  onChange,
}: {
  items: PiercingItem[];
  onChange: (id: string, placement: Placement) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);

  function box() {
    const stage = stageRef.current?.parentElement;
    if (!stage) return null;
    return { width: stage.clientWidth, height: stage.clientHeight };
  }

  function onDrag(item: PiercingItem, event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("[data-handle]")) return;
    event.stopPropagation();
    const metrics = box();
    if (!metrics) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = item.placement;
    const move = (ev: PointerEvent) => {
      onChange(item.id, {
        ...origin,
        left: clamp(origin.left + ((ev.clientX - startX) / metrics.width) * 100, -20, 90),
        top: clamp(origin.top + ((ev.clientY - startY) / metrics.height) * 100, -10, 90),
      });
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function onResize(item: PiercingItem, event: ReactPointerEvent<HTMLSpanElement>) {
    event.stopPropagation();
    event.preventDefault();
    const metrics = box();
    if (!metrics) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = item.placement;
    const move = (ev: PointerEvent) => {
      const width = clamp(origin.width + ((ev.clientX - startX) / metrics.width) * 100, 6, 80);
      const height = clamp(origin.height + ((ev.clientY - startY) / metrics.height) * 100, 4, 40);
      onChange(item.id, { ...origin, width, height });
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  return (
    <div ref={stageRef} className="pointer-events-none absolute inset-0 z-40">
      {items.map((item) => (
        <div
          key={item.id}
          data-piercing={item.kind}
          className="group pointer-events-auto absolute cursor-grab touch-none active:cursor-grabbing"
          style={{
            top: `${item.placement.top}%`,
            left: `${item.placement.left}%`,
            width: `${item.placement.width}%`,
            height: `${item.placement.height}%`,
          }}
          onPointerDown={(event) => onDrag(item, event)}
        >
          <img src={item.src} alt="" draggable={false} className="h-full w-full object-contain" />
          <span
            data-handle
            data-no-swipe
            onPointerDown={(event) => onResize(item, event)}
            className="absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize rounded-sm border border-[#F43F5E]/40 bg-white opacity-0 shadow-sm group-hover:opacity-100"
          />
        </div>
      ))}
    </div>
  );
}
