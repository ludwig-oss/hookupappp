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

export function ComparisonCard({
  badge,
  outfitId,
  garmentSrc,
  placement,
  onPlacement,
  onNext,
  onPrev,
  base,
  extra,
}: {
  badge: string;
  outfitId: OutfitId;
  garmentSrc: string | null;
  placement: Placement;
  onPlacement: (placement: Placement) => void;
  onNext: () => void;
  onPrev: () => void;
  base: ReactNode;
  extra?: ReactNode;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const swipeStart = useRef<number | null>(null);

  function onGarmentPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = placement;
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);

    const move = (ev: PointerEvent) => {
      onPlacement({
        ...origin,
        left: clamp(origin.left + ((ev.clientX - startX) / rect.width) * 100, 0, 70),
        top: clamp(origin.top + ((ev.clientY - startY) / rect.height) * 100, 28, 80),
      });
    };
    const end = () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
  }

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
      <span className="absolute left-3 top-3 z-30 rounded-full bg-black/40 px-3 py-1 text-xs uppercase text-white">
        {badge}
      </span>
      {base}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={outfitId}
          data-garment
          className="absolute z-20 cursor-grab touch-none overflow-hidden active:cursor-grabbing"
          style={{
            top: `${clamp(placement.top, 28, 80)}%`,
            left: `${placement.left}%`,
            width: `${placement.width}%`,
            height: `${Math.max(12, 90 - clamp(placement.top, 28, 80))}%`,
          }}
          initial={slide.initial}
          animate={slide.animate}
          exit={slide.exit}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          onPointerDown={onGarmentPointerDown}
        >
          <ClothingLayer id={outfitId} uploadedSrc={garmentSrc} />
        </motion.div>
      </AnimatePresence>
      {extra}
      <button
        type="button"
        data-no-swipe
        aria-label="Next outfit"
        onClick={onNext}
        className="absolute bottom-4 left-1/2 z-30 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
      >
        <ChevronUp size={28} strokeWidth={2.6} color="#4ADE80" />
      </button>
    </article>
  );
}
