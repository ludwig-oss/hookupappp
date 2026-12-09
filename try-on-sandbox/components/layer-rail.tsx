"use client";

import { Sparkles } from "lucide-react";
import { SoftIcon } from "@/components/ui/soft-icon";
import type { LayerId } from "@/lib/wardrobe";

function Icon({ layer }: { layer: LayerId }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      {layer === "hat" ? <path d="M4 15h16M6 15c.4-4 2.4-7 6-7s5.6 3 6 7" {...common} /> : null}
      {layer === "glasses" ? <path d="M3 10h7v5H3zM14 10h7v5h-7zM10 12h4" {...common} /> : null}
      {layer === "earrings" ? <path d="M8 7v4a3 3 0 1 0 0 6M16 7v4a3 3 0 1 0 0 6" {...common} /> : null}
      {layer === "jacket" ? <path d="M8 6l4 2 4-2 3 3-2 2v9H7V11L5 9zM10 11v7M14 11v7" {...common} /> : null}
      {layer === "top" ? <path d="M8 6l4 2 4-2 4 4-3 2v8H7v-8L4 10z" {...common} /> : null}
      {layer === "bottoms" ? <path d="M8 4h8l1 16h-4l-1-8-1 8H7z" {...common} /> : null}
      {layer === "dress" ? <path d="M9 4h6l2 4 4 12H3l4-12z" {...common} /> : null}
      {layer === "gloves" ? <path d="M7 9V5M10 9V4M13 9V5M7 9h6v9a3 3 0 0 1-6 0z" {...common} /> : null}
      {layer === "bag" ? <path d="M8 9h8v11H8zM10 9V7a2 2 0 0 1 4 0v2" {...common} /> : null}
      {layer === "shoes" ? <path d="M3 16c4-1 6-4 8-4h8v4H3z" {...common} /> : null}
    </svg>
  );
}

const HEAD: { layer: LayerId; label: string }[] = [
  { layer: "hat", label: "Hat" },
  { layer: "glasses", label: "Glasses" },
  { layer: "earrings", label: "Earrings" },
];

const TAIL: { layer: LayerId; label: string }[] = [
  { layer: "gloves", label: "Gloves" },
  { layer: "bag", label: "Handbag" },
  { layer: "shoes", label: "Shoes" },
];

const SEPARATES: { layer: LayerId; label: string }[] = [
  { layer: "jacket", label: "Jacket" },
  { layer: "top", label: "Shirt" },
  { layer: "bottoms", label: "Trousers" },
];

export function LayerRail({
  active,
  worn,
  onCycle,
  onShuffle,
}: {
  active: LayerId;
  worn: Partial<Record<LayerId, number>>;
  onCycle: (layer: LayerId, step: 1 | -1) => void;
  onShuffle: () => void;
}) {
  const onePiece = worn.dress != null;
  const rows = [...HEAD, ...(onePiece ? [{ layer: "dress" as const, label: "Full Outfit" }] : SEPARATES), ...TAIL];

  return (
    <div className="pointer-events-none absolute bottom-16 right-2 top-14 z-[60] flex min-h-0 flex-col items-end gap-2">
      <div
        data-no-swipe
        data-no-zoom
        data-rail-mode={onePiece ? "outfit" : "separates"}
        className="pointer-events-auto flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-visible rounded-full border border-white/80 bg-white/75 p-1 shadow-[0_12px_28px_rgba(244,63,94,0.16)] backdrop-blur-md"
      >
        {rows.map((row) => {
          const selected = row.layer === active;
          const on = worn[row.layer] != null;
          return (
            <div key={row.label} className="group/row flex items-center justify-end">
              <div
                className={`flex flex-col overflow-hidden text-[#1F1A1D] ${
                  selected ? "w-4 opacity-100" : "w-0 opacity-0 group-hover/row:w-4 group-hover/row:opacity-100"
                }`}
              >
                <button
                  type="button"
                  data-cycle-up={row.layer}
                  aria-label={`Previous ${row.label}`}
                  title={`Previous ${row.label}`}
                  onClick={() => onCycle(row.layer, -1)}
                  className="flex h-4 w-4 items-center justify-center text-[9px] leading-none"
                >
                  ▲
                </button>
                <button
                  type="button"
                  data-cycle-down={row.layer}
                  aria-label={`Next ${row.label}`}
                  title={`Next ${row.label}`}
                  onClick={() => onCycle(row.layer, 1)}
                  className="flex h-4 w-4 items-center justify-center text-[9px] leading-none"
                >
                  ▼
                </button>
              </div>
              <button
                type="button"
                data-layer-cycle={row.layer}
                title={row.label}
                aria-label={row.label}
                aria-pressed={selected}
                onClick={() => onCycle(row.layer, 1)}
                className={`relative flex h-8 w-8 items-center justify-center rounded-full ${
                  selected ? "bg-[#F43F5E] text-white" : "text-[#1F1A1D] hover:bg-[#F3ECEA]"
                }`}
              >
                <SoftIcon id={selected ? `${row.layer}-on` : row.layer}>
                  <Icon layer={row.layer} />
                </SoftIcon>
                {on ? <span className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${selected ? "bg-white" : "bg-[#F43F5E]"}`} /> : null}
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        data-no-swipe
        data-no-zoom
        data-shuffle
        title="Shuffle / Dress Me Up"
        aria-label="Shuffle / Dress Me Up"
        onClick={onShuffle}
        className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F43F5E] text-white shadow-[0_10px_24px_rgba(244,63,94,0.28)] hover:bg-[#FB7185]"
      >
        <Sparkles size={16} />
      </button>
    </div>
  );
}
