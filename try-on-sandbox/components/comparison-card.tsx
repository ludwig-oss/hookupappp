"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronUp, Eye, Minus, Plus, Upload } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { SkeletonBars } from "@/components/ui/skeleton";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { LayerRail } from "@/components/layer-rail";
import { PiercingLayers } from "@/components/piercing-layers";
import { ClothingLayer } from "@/components/photo-layers";
import { clamp, type Placement } from "@/lib/features";
import type { PiercingItem } from "@/lib/piercings";
import { LAYER_IDS, LAYER_LABEL, type LayerId } from "@/lib/wardrobe";

const slide = {
  initial: { y: 180, opacity: 0, scale: 0.95 },
  animate: { y: 0, opacity: 1, scale: 1 },
  exit: { y: -180, opacity: 0, scale: 0.95 },
};

const spring = { type: "spring" as const, stiffness: 260, damping: 24 };

export type LookPiece = {
  layer: LayerId;
  key: string;
  variantKey: string;
  src: string | null;
  placement: Placement;
  base: Placement;
  z: number;
  delay: number;
  direction: 1 | -1;
};

type PhotoFrame = { x: number; y: number; scale: number };

function Badge({ children }: { children: string }) {
  return (
    <span className="absolute left-3 top-3 z-[60] rounded-full border border-white/70 bg-white/75 px-3 py-1 text-xs uppercase tracking-[0.08em] text-[#1F1A1D] shadow-sm backdrop-blur-md">
      {children}
    </span>
  );
}

function NextButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-no-swipe
      data-no-zoom
      aria-label="Next piece"
      onClick={onClick}
      className="absolute bottom-4 left-1/2 z-[60] flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-[0_8px_24px_rgba(244,63,94,0.18)]"
    >
      <ChevronUp size={28} strokeWidth={2.6} color="#F43F5E" />
    </button>
  );
}

export function OutfitPieceCard({
  layer,
  variantKey,
  garmentSrc,
  onNext,
  onRemove,
  canRemove,
  onUpload,
}: {
  layer: LayerId;
  variantKey: string;
  garmentSrc: string | null;
  onNext: () => void;
  onRemove: () => void;
  canRemove: boolean;
  onUpload: (file: File) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [over, setOver] = useState(false);
  const label = layer === "earrings" ? "earrings" : LAYER_LABEL[layer].toLowerCase();
  return (
    <article
      className={`relative aspect-[3/5] w-full min-w-0 overflow-hidden rounded-[28px] border border-white bg-[#F3ECEA] shadow-[0_18px_40px_rgba(244,63,94,0.12)] ${over ? "ring-2 ring-[#F43F5E]" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) onUpload(file);
      }}
    >
      <Badge>Outfit Piece</Badge>
      {canRemove ? (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="absolute right-3 top-3 z-[60] rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase text-[#1F1A1D] shadow-sm"
        >
          Remove Item
        </button>
      ) : null}
      <Sheet open={confirm} title="Remove this item?" onClose={() => setConfirm(false)}>
        <p className="mt-2 text-sm text-[#1F1A1D]/75">This takes the piece off the look. The photo stays.</p>
        <div className="mt-16 border-t border-[#F3ECEA] pt-8">
          <button
            type="button"
            className="w-full rounded-full bg-[#9F1239] px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white"
            onClick={() => {
              setConfirm(false);
              onRemove();
            }}
          >
            Delete item
          </button>
        </div>
      </Sheet>
      <div className="absolute inset-0 flex items-center justify-center p-8">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${layer}:${variantKey}`}
            className="h-[82%] w-[82%]"
            initial={slide.initial}
            animate={slide.animate}
            exit={slide.exit}
            transition={spring}
          >
            {garmentSrc ? <ClothingLayer uploadedSrc={garmentSrc} /> : null}
          </motion.div>
        </AnimatePresence>
        <label className="absolute inset-x-6 bottom-16 z-20 flex cursor-pointer flex-col items-center gap-2 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#F43F5E] px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.25)]">
            <Upload size={15} />
            {garmentSrc ? `Replace ${label}` : `Upload ${label}`}
          </span>
          <span className="text-[11px] leading-4 text-[#1F1A1D]/70">
            {layer === "earrings"
              ? "Your photo stays. White is cut out, then the earrings land on an ear. Drag and resize them there."
              : "Your photo stays. White is cut out, then this piece shows on the look."}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onUpload(file);
            }}
          />
        </label>
      </div>
      <NextButton onClick={onNext} />
    </article>
  );
}

export function LookCard({
  pieces,
  active,
  worn,
  onPlacement,
  onCycle,
  onShuffle,
  onActivate,
  onNext,
  onPrev,
  base,
  extra,
  onRemovePhoto,
  showRemovePhoto,
  onRequestPhoto,
  faceEditing,
  onHoldOriginal,
  onReelStep,
  piercings,
  onPiercingPlacement,
}: {
  pieces: LookPiece[];
  active: LayerId;
  worn: Partial<Record<LayerId, number>>;
  onPlacement: (layer: LayerId, placement: Placement) => void;
  onCycle: (layer: LayerId, step: 1 | -1) => void;
  onShuffle: () => void;
  onActivate: (layer: LayerId) => void;
  onNext: () => void;
  onPrev: () => void;
  base: ReactNode;
  extra?: ReactNode;
  onRemovePhoto: () => void;
  showRemovePhoto: boolean;
  onRequestPhoto: () => void;
  faceEditing?: boolean;
  onHoldOriginal?: (holding: boolean) => void;
  onReelStep?: (direction: 1 | -1) => void;
  piercings?: PiercingItem[];
  onPiercingPlacement?: (id: string, placement: Placement) => void;
}) {
  const cardRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<number | null>(null);
  const [photo, setPhoto] = useState<PhotoFrame>({ x: 0, y: 0, scale: 1 });
  const [expanded, setExpanded] = useState(false);
  const [confirmPhoto, setConfirmPhoto] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [expanded]);
  const photoRef = useRef(photo);
  photoRef.current = photo;
  const directionRef = useRef<Partial<Record<LayerId, 1 | -1>>>({});
  for (const piece of pieces) directionRef.current[piece.layer] = piece.direction;
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;
  const onPlacementRef = useRef(onPlacement);
  onPlacementRef.current = onPlacement;

  function metrics() {
    const stage = stageRef.current;
    if (!stage) return null;
    return { width: stage.offsetWidth, height: stage.offsetHeight, zoom: 1 };
  }

  function zoomPiece(layer: LayerId, deltaY: number) {
    const piece = piecesRef.current.find((item) => item.layer === layer);
    if (!piece) return;
    const factor = deltaY < 0 ? 1.06 : 0.94;
    const width = clamp(piece.placement.width * factor, 8, 120);
    const height = clamp(piece.placement.height * factor, 6, 120);
    const centerX = piece.placement.left + piece.placement.width / 2;
    const centerY = piece.placement.top + piece.placement.height / 2;
    onPlacementRef.current(layer, {
      width,
      height,
      left: clamp(centerX - width / 2, -20, 90),
      top: clamp(centerY - height / 2, -8, 92),
    });
  }

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("[data-no-zoom]")) return;
      event.preventDefault();
      const garment = target.closest("[data-garment]") as HTMLElement | null;
      if (garment?.dataset.layer) {
        zoomPiece(garment.dataset.layer as LayerId, event.deltaY);
        return;
      }
      setPhoto((current) => ({ ...current, scale: clamp(current.scale + (event.deltaY < 0 ? 0.08 : -0.08), 0.55, 2.6) }));
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);

  function nudgePhoto(delta: number) {
    setPhoto((current) => ({ ...current, scale: clamp(current.scale + delta, 0.55, 2.6) }));
  }

  function onPhotoPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("[data-garment],[data-handle],[data-no-swipe],[data-piercing]")) return;
    event.stopPropagation();
    const box = metrics();
    if (!box) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = photoRef.current;
    const move = (ev: PointerEvent) => {
      setPhoto({
        ...origin,
        x: clamp(origin.x + ((ev.clientX - startX) / box.width) * 100, -45, 45),
        y: clamp(origin.y + ((ev.clientY - startY) / box.height) * 100, -45, 45),
        scale: origin.scale,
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

  function onGarmentPointerDown(layer: LayerId, placement: Placement, event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("[data-handle]")) return;
    event.stopPropagation();
    onActivate(layer);
    const box = metrics();
    if (!box) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = placement;
    const element = event.currentTarget;
    const move = (ev: PointerEvent) => {
      onPlacement(layer, {
        ...origin,
        left: clamp(origin.left + (ev.clientX - startX) / box.zoom / box.width * 100, -20, 90),
        top: clamp(origin.top + (ev.clientY - startY) / box.zoom / box.height * 100, -8, 92),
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

  function onWidthEdgePointerDown(
    layer: LayerId,
    placement: Placement,
    baseWidth: number,
    edge: "left" | "right",
    event: ReactPointerEvent<HTMLSpanElement>,
  ) {
    event.stopPropagation();
    event.preventDefault();
    onActivate(layer);
    const box = metrics();
    if (!box) return;
    const startX = event.clientX;
    const origin = placement;
    const centerX = origin.left + origin.width / 2;
    const element = event.currentTarget;
    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - startX) / box.zoom / box.width) * 100;
      const signed = edge === "right" ? dx : -dx;
      const width = clamp(origin.width + signed * 2, baseWidth * 0.5, baseWidth * 1.8);
      onPlacement(layer, {
        top: origin.top,
        height: origin.height,
        width,
        left: clamp(centerX - width / 2, -30, 100),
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
      /* The pointer can already be gone; window listeners still track the resize. */
    }
  }

  function onResizePointerDown(
    layer: LayerId,
    placement: Placement,
    corner: "nw" | "ne" | "sw" | "se",
    event: ReactPointerEvent<HTMLSpanElement>,
  ) {
    event.stopPropagation();
    event.preventDefault();
    onActivate(layer);
    const box = metrics();
    if (!box) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = placement;
    const element = event.currentTarget;
    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - startX) / box.zoom / box.width) * 100;
      const dy = ((ev.clientY - startY) / box.zoom / box.height) * 100;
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
      onPlacement(layer, { top, left, width, height });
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
    <>
    {expanded ? <div className="aspect-[3/5] w-full" /> : null}
    <AnimatePresence>
      {expanded ? (
        <motion.button
          type="button"
          aria-label="Close look"
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setExpanded(false)}
        />
      ) : null}
    </AnimatePresence>
    <motion.article
      ref={cardRef}
      layout
      className={
        expanded
          ? "fixed inset-0 z-50 aspect-auto overflow-hidden rounded-none border-0 bg-white"
          : "relative aspect-[3/5] w-full min-w-0 overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_18px_40px_rgba(244,63,94,0.14)]"
      }
      style={{ touchAction: "none" }}
      onPointerDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("[data-garment],[data-no-swipe],[data-photo],[data-piercing]")) return;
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
      <div ref={stageRef} className="absolute inset-0">
        <div
          data-photo
          className="absolute inset-0 z-10 cursor-grab touch-none active:cursor-grabbing"
          style={{ transform: `translate(${photo.x}%, ${photo.y}%) scale(${photo.scale})`, transformOrigin: "center center" }}
          onPointerDown={onPhotoPointerDown}
        >
          {base}
        </div>
        {LAYER_IDS.map((layer) => {
          const piece = pieces.find((item) => item.layer === layer);
          return (
            <AnimatePresence key={layer} mode="popLayout" initial={false}>
              {piece?.src ? (
                <motion.div
                  key={piece.key}
                  data-garment
                  data-layer={piece.layer}
                  className="group absolute cursor-grab touch-none active:cursor-grabbing"
                  style={{
                    top: `${piece.placement.top}%`,
                    left: `${piece.placement.left}%`,
                    width: `${piece.placement.width}%`,
                    height: `${piece.placement.height}%`,
                    zIndex: piece.z,
                  }}
                  variants={{
                    initial: () => {
                      const direction = directionRef.current[piece.layer] ?? 1;
                      return { y: direction < 0 ? -180 : 180, opacity: 0, scale: 0.95 };
                    },
                    animate: { y: 0, opacity: 1, scale: 1 },
                    exit: () => {
                      const direction = directionRef.current[piece.layer] ?? 1;
                      return { y: direction < 0 ? 180 : -180, opacity: 0, scale: 0.95 };
                    },
                  }}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ ...spring, delay: piece.delay }}
                  onPointerDown={(event) => onGarmentPointerDown(piece.layer, piece.placement, event)}
                >
                  <div className={piece.z === 48 ? "h-full w-full origin-center rotate-[22deg]" : "h-full w-full"}>
                    <ClothingLayer uploadedSrc={piece.src} />
                  </div>
                  {handles.map((handle) => (
                    <span
                      key={handle.corner}
                      data-handle
                      data-no-swipe
                      onPointerDown={(event) => onResizePointerDown(piece.layer, piece.placement, handle.corner, event)}
                      className={`absolute z-30 h-3 w-3 rounded-sm border border-[#F43F5E]/30 bg-white shadow-sm ${handle.className} ${
                        piece.layer === active ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    />
                  ))}
                  {(["left", "right"] as const).map((edge) => (
                    <span
                      key={edge}
                      data-handle
                      data-width-edge={edge}
                      data-no-swipe
                      aria-label={edge === "left" ? "Narrow from the left edge" : "Widen from the right edge"}
                      onPointerDown={(event) => onWidthEdgePointerDown(piece.layer, piece.placement, piece.base.width, edge, event)}
                      className={`absolute top-1/2 z-30 flex h-7 w-4 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-[#F43F5E]/30 bg-white text-[#F43F5E] shadow-sm ${
                        edge === "left" ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2"
                      } ${piece.layer === active ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                    >
                      {edge === "left" ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
                    </span>
                  ))}
                </motion.div>
              ) : null}
            </AnimatePresence>
          );
        })}
        {piercings && onPiercingPlacement ? <PiercingLayers items={piercings} onChange={onPiercingPlacement} /> : null}
        {extra}
      </div>
      <Badge>Your Look</Badge>
      <button
        type="button"
        data-no-swipe
        data-no-zoom
        onClick={() => setExpanded((open) => !open)}
        className="absolute left-28 top-3 z-[60] rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1F1A1D] shadow-sm"
      >
        {expanded ? "Close" : "Full screen"}
      </button>
      {faceEditing ? (
        <div className="pointer-events-none absolute left-3 top-12 z-[60] inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1F1A1D] shadow-sm">
          <SkeletonBars />
          Editing face
        </div>
      ) : null}
      {showRemovePhoto ? null : (
        <button
          type="button"
          data-no-swipe
          data-no-zoom
          onClick={onRequestPhoto}
          className="absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-[#F43F5E] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.25)] hover:bg-[#FB7185]"
        >
          <Upload size={15} />
          Upload Your Photo
        </button>
      )}
      {showRemovePhoto ? (
        <button
          type="button"
          data-no-swipe
          data-no-zoom
          onClick={() => setConfirmPhoto(true)}
          className="absolute right-3 top-3 z-[60] rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase text-[#1F1A1D] shadow-sm"
        >
          Remove
        </button>
      ) : null}
      {onReelStep ? (
        <div data-no-swipe data-no-zoom className="absolute bottom-14 left-3 z-[60] flex items-center gap-1 rounded-full border border-white/80 bg-white/80 p-1 shadow-[0_8px_20px_rgba(244,63,94,0.12)] backdrop-blur-md">
          <button type="button" data-reel="prev" aria-label="Previous look" onClick={() => onReelStep(-1)} className="flex h-7 w-7 items-center justify-center rounded-full text-[#F43F5E]">
            <ChevronLeft size={16} />
          </button>
          <button type="button" data-reel="next" aria-label="Next look" onClick={() => onReelStep(1)} className="flex h-7 w-7 items-center justify-center rounded-full text-[#F43F5E]">
            <ChevronRight size={16} />
          </button>
        </div>
      ) : null}
      <div data-no-swipe data-no-zoom className="absolute bottom-4 left-3 z-[60] flex items-center gap-1 rounded-full border border-white/80 bg-white/80 p-1 shadow-[0_8px_20px_rgba(244,63,94,0.12)] backdrop-blur-md">
        <button type="button" data-zoom="out" aria-label="Zoom out" onClick={() => nudgePhoto(-0.15)} className="flex h-7 w-7 items-center justify-center rounded-full text-[#1F1A1D]">
          <Minus size={14} />
        </button>
        <button type="button" data-zoom="in" aria-label="Zoom in" onClick={() => nudgePhoto(0.15)} className="flex h-7 w-7 items-center justify-center rounded-full text-[#1F1A1D]">
          <Plus size={14} />
        </button>
        <button
          type="button"
          data-compare
          aria-label="Hold to compare original"
          title="Hold to compare original"
          onPointerDown={() => onHoldOriginal?.(true)}
          onPointerUp={() => onHoldOriginal?.(false)}
          onPointerLeave={() => onHoldOriginal?.(false)}
          onPointerCancel={() => onHoldOriginal?.(false)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#F43F5E]"
        >
          <Eye size={14} />
        </button>
      </div>
      <LayerRail active={active} worn={worn} onCycle={onCycle} onShuffle={onShuffle} />
      <NextButton onClick={onNext} />
    </motion.article>
    <Sheet open={confirmPhoto} title="Remove this photo?" onClose={() => setConfirmPhoto(false)}>
      <p className="mt-2 text-sm text-[#1F1A1D]/75">The outfit layers stay in your wardrobe. This only clears the portrait.</p>
      <div className="mt-16 border-t border-[#F3ECEA] pt-8">
        <button
          type="button"
          className="w-full rounded-full bg-[#9F1239] px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          onClick={() => {
            setConfirmPhoto(false);
            setExpanded(false);
            onRemovePhoto();
          }}
        >
          Delete photo
        </button>
      </div>
    </Sheet>
    </>
  );
}
