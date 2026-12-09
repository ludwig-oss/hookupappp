"use client";

import { LoaderCircle } from "lucide-react";
import {
  BROW_STYLES,
  CHIN_STYLES,
  FACE_TABS,
  NECK_STYLES,
  NOSE_STYLES,
  type FaceFeature,
  type FaceSelection,
  type StyleOption,
} from "@/lib/face-styles";

function Mark({ feature, id }: { feature: FaceFeature; id: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 48 18" className="h-4 w-10" aria-hidden>
      {feature === "eyebrows" && id === "original" ? <path d="M6 12 C12 8 18 8 22 11 M26 11 C30 8 36 8 42 12" {...common} /> : null}
      {feature === "eyebrows" && id === "thick-straight" ? <path d="M6 10 H22 M26 10 H42" {...common} strokeWidth={3} /> : null}
      {feature === "eyebrows" && id === "high-arched" ? <path d="M6 14 C12 4 18 4 22 12 M26 12 C30 4 36 4 42 14" {...common} /> : null}
      {feature === "eyebrows" && id === "thin-90s" ? <path d="M10 11 C14 9 18 9 22 11 M26 11 C30 9 34 9 38 11" {...common} /> : null}
      {feature === "eyebrows" && id === "soft-feathered" ? <path d="M6 12 C14 7 20 9 24 12 M24 12 C28 9 34 7 42 12" {...common} strokeWidth={1.2} /> : null}
      {feature === "eyebrows" && id === "bleached" ? <path d="M6 11 H22 M26 11 H42" {...common} strokeWidth={2} opacity={0.45} /> : null}
      {feature === "eyebrows" && id === "no-brows" ? <path d="M8 12 H40" {...common} strokeDasharray="2 3" opacity={0.4} /> : null}
      {feature === "nose" && id === "original" ? <path d="M24 2 V12 M18 16 H30" {...common} /> : null}
      {feature === "nose" && id === "slimmer-bridge" ? <path d="M24 2 V13 M20 16 H28" {...common} /> : null}
      {feature === "nose" && id === "lifted-tip" ? <path d="M24 2 V10 C24 13 29 14 30 12" {...common} /> : null}
      {feature === "nose" && id === "softer-contour" ? <path d="M24 3 C22 8 22 12 24 14 C26 12 26 8 24 3 M16 16 H32" {...common} /> : null}
      {feature === "chin" && id === "original" ? <path d="M8 4 C16 16 32 16 40 4" {...common} /> : null}
      {feature === "chin" && id === "sharper-vline" ? <path d="M8 3 L24 16 L40 3" {...common} /> : null}
      {feature === "chin" && id === "stronger-jaw" ? <path d="M6 4 H16 L24 15 L32 4 H42" {...common} /> : null}
      {feature === "chin" && id === "softer-rounded" ? <path d="M8 6 C16 16 32 16 40 6" {...common} /> : null}
      {feature === "neck" && id === "original" ? <path d="M16 2 V16 M32 2 V16" {...common} /> : null}
      {feature === "neck" && id === "elongated" ? <path d="M18 1 V17 M30 1 V17" {...common} /> : null}
      {feature === "neck" && id === "slimmer" ? <path d="M20 2 V16 M28 2 V16" {...common} /> : null}
    </svg>
  );
}

function stylesFor(feature: FaceFeature): StyleOption[] {
  if (feature === "eyebrows") return BROW_STYLES;
  if (feature === "nose") return NOSE_STYLES;
  if (feature === "chin") return CHIN_STYLES;
  return NECK_STYLES;
}

export function FaceStudio({
  tab,
  selection,
  pending,
  canGenerate,
  onTab,
  onChoose,
  onGenerateBrows,
  reel,
}: {
  tab: FaceFeature;
  selection: FaceSelection;
  pending: boolean;
  canGenerate: boolean;
  onTab: (tab: FaceFeature) => void;
  onChoose: (feature: FaceFeature, id: string) => void;
  onGenerateBrows: () => void;
  reel?: { id: string; label: string; src: string | null }[];
}) {
  const styles = stylesFor(tab);
  const selected = selection[tab];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">Face studio</h2>
        {tab === "eyebrows" ? (
          <button
            type="button"
            onClick={onGenerateBrows}
            disabled={!canGenerate || pending}
            className="inline-flex items-center gap-1 rounded-full bg-[#F43F5E] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#FB7185] disabled:opacity-40"
          >
            {pending ? <LoaderCircle className="animate-spin" size={12} /> : null}
            Generate all brow looks
          </button>
        ) : null}
      </div>
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-full bg-[#F3ECEA] p-1">
        {FACE_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => onTab(item.id)}
            className={`rounded-full px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
              tab === item.id ? "bg-white text-[#F43F5E] shadow-sm" : "text-[#1F1A1D]/70"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {styles.map((style) => {
          const on = selected === style.id;
          return (
            <button
              key={style.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(tab, style.id)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-left text-[11px] font-semibold ${
                on ? "border-[#F43F5E] bg-[#F43F5E] text-white" : "border-[#F3ECEA] bg-white text-[#1F1A1D]"
              }`}
            >
              <Mark feature={tab} id={style.id} />
              {style.label}
            </button>
          );
        })}
      </div>
      {tab === "eyebrows" && reel && reel.some((frame) => frame.src) ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {reel.filter((frame) => frame.src).map((frame) => (
            <button
              key={frame.id}
              type="button"
              onClick={() => onChoose("eyebrows", frame.id)}
              className={`h-16 w-12 shrink-0 overflow-hidden rounded-xl border ${
                selected === frame.id ? "border-[#F43F5E]" : "border-[#F3ECEA]"
              }`}
            >
              {frame.src ? (
                <img src={frame.src} alt={frame.label} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full items-center px-1 text-center text-[9px] font-semibold uppercase text-[#1F1A1D]/50">{frame.label}</span>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
