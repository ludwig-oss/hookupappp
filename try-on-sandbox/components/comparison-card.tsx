"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ClothingLayer } from "@/components/photo-layers";
import { clamp, type OutfitId, type Placement } from "@/lib/features";

const slide = {
  initial: { y: 180, opacity: 0, scale: 0.95 },
  animate: { y: 0, opacity: 1, scale: 1 },
  exit: { y: -180, opacity: 0, scale: 0.95 },
};

const spring = { type: "spring" as const, stiffness: 260, damping: 24 };

function Badge({ children }: { children: string }) {
  return (
    <span className="absolute left-3 top-3 z-30 rounded-full bg-black/40 px-3 py-1 text-xs uppercase text-white">
      {children}
    </span>
  );
}

function NextButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-no-swipe
      aria-label="Next outfit"
      onClick={onClick}
      className="absolute bottom-4 left-1/2 z-30 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
    >
      <ChevronUp size={28} strokeWidth={2.6} color="#4ADE80" />
    </button>
  );
}

export function OutfitPieceCard({
  outfitId,
  garmentSrc,
  onNext,
  onRemove,
  canRemove,
}: {
  outfitId: OutfitId;
  garmentSrc: string | null;
  onNext: () => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <article className="relative aspect-[3/5] w-full min-w-0 overflow-hidden rounded-2xl bg-[#B5CAD1] shadow-[0_18px_40px_rgba(23,49,56,0.18)]">
      <Badge>Outfit Piece</Badge>
      {canRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="absolute right-3 top-3 z-30 rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase text-[#173138] shadow-sm"
        >
          Remove Item
        </button>
      ) : null}
      <div className="absolute inset-0 flex items-center justify-center p-8">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={outfitId}
            className="h-[82%] w-[82%]"
            initial={slide.initial}
            animate={slide.animate}
            exit={slide.exit}
            transition={spring}
          >
            <ClothingLayer id={outfitId} uploadedSrc={garmentSrc} />
          </motion.div>
        </AnimatePresence>
      </div>
      <NextButton onClick={onNext} />
    </article>
  );
}

export function LookCard({
  outfitId,
  garmentSrc,
  placement,
  onPlacement,
  onNext,
  onPrev,
  base,
  extra,
  onRemovePhoto,
  showRemovePhoto,
}: {
  outfitId: OutfitId;
  garmentSrc: string | null;
  placement: Placement;
  onPlacement: (placement: Placement) => void;
  onNext: () => void;
  onPrev: () => void;
  base: ReactNode;
  extra?: ReactNode;
  onRemovePhoto: () => void;
  showRemovePhoto: boolean;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const swipeStart = useRef<number | null>(null);

  function cardRect() {
    return cardRef.current?.getBoundingClientRect() ?? null;
  }

  function onGarmentPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("[data-handle]")) return;
    event.stopPropagation();
    const rect = cardRect();
    if (!rect) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = placement;
    const element = event.currentTarget;
    const move = (ev: PointerEvent) => {
      onPlacement({
        ...origin,
        left: clamp(origin.left + ((ev.clientX - startX) / rect.width) * 100, -20, 90),
        top: clamp(origin.top + ((ev.clientY - startY) / rect.height) * 100, -8, 92),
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
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      /* The pointer can already be gone; window listeners still track the drag. */
    }
  }

  function onResizePointerDown(corner: "nw" | "ne" | "sw" | "se", event: ReactPointerEvent<HTMLSpanElement>) {
    event.stopPropagation();
    event.preventDefault();
    const rect = cardRect();
    if (!rect) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = placement;
    const element = event.currentTarget;
    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - startX) / rect.width) * 100;
      const dy = ((ev.clientY - startY) / rect.height) * 100;
      let { top, left, width, height } = origin;
      const right = origin.left + origin.width;
      const bottom = origin.top + origin.height;
      if (corner.includes("e")) width = clamp(origin.width + dx, 8, 110);
      if (corner.includes("s")) height = clamp(origin.height + dy, 6, 110);
      if (corner.includes("w")) {
        left = clamp(origin.left + dx, -20, right - 8);
        width = right - left;
      }
      if (corner.includes("n")) {
        top = clamp(origin.top + dy, -8, bottom - 6);
        height = bottom - top;
      }
      onPlacement({ top, left, width, height });
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      /* The pointer can already be gone; window listeners still track the resize. */
    }
  }

  const handles = [
    { corner: "nw" as const, className: "left-1 top-1 cursor-nwse-resize" },
    { corner: "ne" as const, className: "right-1 top-1 cursor-nesw-resize" },
    { corner: "sw" as const, className: "bottom-1 left-1 cursor-nesw-resize" },
    { corner: "se" as const, className: "bottom-1 right-1 cursor-nwse-resize" },
  ];

  return (
    <article
      ref={cardRef}
      className="relative aspect-[3/5] w-full min-w-0 overflow-hidden rounded-2xl bg-[#B5CAD1] shadow-[0_18px_40px_rgba(23,49,56,0.18)]"
      style={{ touchAction: "none" }}
      onPointerDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("[data-garment],[data-no-swipe]")) return;
        swipeStart.current = event.clientY;
      }}
      onPointerUp={(event) => {
        if (swipeStart.current == null) return;
        const delta = event.clientY - swipeStart.current;
        swipeStart.current = null;
        if (delta <= -48) onNext();
        else if (delta >= 48) onPrev();
      }}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
    >
      <Badge>Your Look</Badge>
      {showRemovePhoto ? (
        <button
          type="button"
          data-no-swipe
          onClick={onRemovePhoto}
          className="absolute right-3 top-3 z-30 rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase text-[#173138] shadow-sm"
        >
          Remove
        </button>
      ) : null}
      {base}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={outfitId}
          data-garment
          className="group absolute z-20 cursor-grab touch-none active:cursor-grabbing"
          style={{
            top: `${placement.top}%`,
            left: `${placement.left}%`,
            width: `${placement.width}%`,
            height: `${placement.height}%`,
          }}
          initial={slide.initial}
          animate={slide.animate}
          exit={slide.exit}
          transition={spring}
          onPointerDown={onGarmentPointerDown}
        >
          <ClothingLayer id={outfitId} uploadedSrc={garmentSrc} />
          {handles.map((handle) => (
            <span
              key={handle.corner}
              data-handle
              data-no-swipe
              onPointerDown={(event) => onResizePointerDown(handle.corner, event)}
              className={`absolute z-30 h-3 w-3 rounded-sm border border-[#173138]/25 bg-white opacity-0 shadow-sm group-hover:opacity-100 ${handle.className}`}
            />
          ))}
        </motion.div>
      </AnimatePresence>
      {extra}
      <NextButton onClick={onNext} />
    </article>
  );
}
