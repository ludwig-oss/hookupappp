"use client";

import { ConfirmButton } from "@/components/ui/confirm-button";
import { SoftIcon } from "@/components/ui/soft-icon";
import { SkeletonBars } from "@/components/ui/skeleton";
import { FACE_TABS, HAIR_COLORS, stylesFor, type FaceFeature, type FaceSelection, type HairColorId } from "@/lib/face-styles";

function Mark({ feature, id }: { feature: FaceFeature; id: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 48 18" className="h-4 w-10" aria-hidden>
      {feature === "hair" && id === "original" ? <path d="M8 14 C12 4 36 4 40 14" {...common} /> : null}
      {feature === "hair" && id === "buzz-cut" ? <path d="M10 12 H38" {...common} /> : null}
      {feature === "hair" && id === "textured-fringe" ? <path d="M8 8 C16 14 24 6 32 14 C36 10 40 8 42 10" {...common} /> : null}
      {feature === "hair" && id === "slicked-back" ? <path d="M8 14 C18 6 30 6 42 4" {...common} /> : null}
      {feature === "hair" && id === "curly-medium" ? <path d="M8 12 C10 6 14 14 18 8 C22 14 26 6 30 12 C34 6 38 14 42 8" {...common} /> : null}
      {feature === "hair" && id === "long-layers" ? <path d="M12 3 C8 10 10 16 14 16 M24 2 V16 M36 3 C40 10 38 16 34 16" {...common} /> : null}
      {feature === "hair" && id === "bob-cut" ? <path d="M10 6 C10 16 38 16 38 6" {...common} /> : null}
      {feature === "hair" && id === "high-ponytail" ? <path d="M8 14 C16 8 32 8 40 4 M40 4 C36 8 34 12 36 16" {...common} /> : null}
      {feature === "beard" && id === "original" ? <path d="M10 4 C16 14 32 14 38 4" {...common} /> : null}
      {feature === "beard" && id === "clean-shaven" ? <path d="M12 6 C18 12 30 12 36 6" {...common} opacity={0.45} /> : null}
      {feature === "beard" && id === "light-stubble" ? <path d="M12 7 C18 13 30 13 36 7" {...common} strokeDasharray="0.8 3" /> : null}
      {feature === "beard" && id === "heavy-stubble" ? <path d="M12 6 C18 14 30 14 36 6" {...common} strokeDasharray="1.2 2" /> : null}
      {feature === "beard" && id === "full-beard" ? <path d="M8 4 C14 16 34 16 40 4 V8 C32 16 16 16 8 8 Z" {...common} /> : null}
      {feature === "beard" && id === "goatee" ? <path d="M20 6 C20 14 28 14 28 6 M16 5 H32" {...common} /> : null}
      {feature === "beard" && id === "mustache" ? <path d="M14 8 H34" {...common} /> : null}
      {feature === "beard" && id === "boxed-beard" ? <path d="M16 5 H32 V14 H16 Z" {...common} /> : null}
      {feature === "eyes" && id === "original" ? <path d="M8 10 C14 6 20 6 24 10 C20 14 14 14 8 10 M32 10 C36 6 42 6 46 10" {...common} /> : null}
      {feature === "eyes" && id === "almond-lift" ? <path d="M6 12 C14 6 22 6 26 9 M30 9 C34 6 42 6 46 12" {...common} /> : null}
      {feature === "eyes" && id === "brighter" ? <path d="M6 10 C14 4 22 4 26 10 C22 16 14 16 6 10 M30 10 C36 4 44 4 48 10 C44 16 36 16 30 10" {...common} /> : null}
      {feature === "eyes" && id === "softer-hooded" ? <path d="M8 8 H24 M8 12 C14 15 20 15 24 12 M32 8 H46 M32 12 C38 15 44 15 46 12" {...common} /> : null}
      {feature === "eyebrows" && id === "original" ? <path d="M6 12 C12 8 18 8 22 11 M26 11 C30 8 36 8 42 12" {...common} /> : null}
      {feature === "eyebrows" && id === "thick-straight" ? <path d="M6 10 H22 M26 10 H42" {...common} strokeWidth={3} /> : null}
      {feature === "eyebrows" && id === "high-arched" ? <path d="M6 14 C12 4 18 4 22 12 M26 12 C30 4 36 4 42 14" {...common} /> : null}
      {feature === "eyebrows" && id === "thin-90s" ? <path d="M10 11 C14 9 18 9 22 11 M26 11 C30 9 34 9 38 11" {...common} /> : null}
      {feature === "eyebrows" && id === "soft-feathered" ? <path d="M6 12 C14 7 20 9 24 12 M24 12 C28 9 34 7 42 12" {...common} strokeWidth={1.2} /> : null}
      {feature === "eyebrows" && id === "bleached" ? <path d="M6 11 H22 M26 11 H42" {...common} strokeWidth={2} opacity={0.45} /> : null}
      {feature === "nose" && id === "original" ? <path d="M24 2 V12 M18 16 H30" {...common} /> : null}
      {feature === "nose" && id === "slimmer-bridge" ? <path d="M24 2 V13 M20 16 H28" {...common} /> : null}
      {feature === "nose" && id === "lifted-tip" ? <path d="M24 2 V10 C24 13 29 14 30 12" {...common} /> : null}
      {feature === "nose" && id === "softer-contour" ? <path d="M24 3 C22 8 22 12 24 14 C26 12 26 8 24 3 M16 16 H32" {...common} /> : null}
      {feature === "chin" && id === "original" ? <path d="M8 4 C16 16 32 16 40 4" {...common} /> : null}
      {feature === "chin" && id === "sharper-vline" ? <path d="M8 3 L24 16 L40 3" {...common} /> : null}
      {feature === "chin" && id === "stronger-jaw" ? <path d="M6 4 H16 L24 15 L32 4 H42" {...common} /> : null}
      {feature === "chin" && id === "lifted-chin" ? <path d="M10 8 C16 14 32 14 38 8" {...common} /> : null}
      {feature === "retouch" && id === "original" ? <path d="M8 12 H40" {...common} /> : null}
      {feature === "retouch" && id === "smooth-wrinkles" ? <path d="M8 8 C16 12 32 12 40 8 M8 14 C16 11 32 11 40 14" {...common} /> : null}
      {feature === "retouch" && id === "clear-blemishes" ? <path d="M24 4 V14 M18 9 H30" {...common} /> : null}
      {feature === "retouch" && id === "studio-glow" ? <path d="M24 3 L26 8 L32 9 L27 13 L29 18 L24 15 L19 18 L21 13 L16 9 L22 8 Z" {...common} /> : null}
    </svg>
  );
}

export function FaceStudio({
  tab,
  selection,
  pending,
  canGenerate,
  onTab,
  onChoose,
  onGenerateReel,
  reel,
  retouchOpacity,
  onRetouchOpacity,
  hairColor,
  sampledSwatch,
  onHairColor,
  onUploadPng,
  customActive,
  onClearCustom,
}: {
  tab: FaceFeature;
  selection: FaceSelection;
  pending: boolean;
  canGenerate: boolean;
  onTab: (tab: FaceFeature) => void;
  onChoose: (feature: FaceFeature, id: string) => void;
  onGenerateReel: () => void;
  reel?: { id: string; label: string; src: string | null }[];
  retouchOpacity: number;
  onRetouchOpacity: (value: number) => void;
  hairColor: HairColorId;
  sampledSwatch: string;
  onHairColor: (id: HairColorId) => void;
  onUploadPng: (file: File) => void;
  customActive: boolean;
  onClearCustom: () => void;
}) {
  const styles = stylesFor(tab);
  const selected = selection[tab];
  const ready = reel?.filter((frame) => frame.src) ?? [];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">Face studio</h2>
        <ConfirmButton
          onClick={onGenerateReel}
          disabled={!canGenerate || pending}
          className="inline-flex items-center gap-1 rounded-full bg-[#F43F5E] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#FB7185] disabled:opacity-40"
        >
          {pending ? <SkeletonBars /> : null}
          Generate Reel Looks
        </ConfirmButton>
      </div>
      <div className="-mx-4 mb-3 flex gap-1 overflow-x-auto px-4">
        {FACE_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => onTab(item.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${
              tab === item.id ? "bg-white text-[#F43F5E] shadow-sm" : "bg-[#F3ECEA] text-[#1F1A1D]/70"
            }`}
          >
            <SoftIcon id={tab === item.id ? `${item.id}-on` : item.id}>{item.label}</SoftIcon>
          </button>
        ))}
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {styles.map((style) => {
          const on = selected === style.id;
          return (
            <button
              key={style.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(tab, style.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-left text-[11px] font-semibold ${
                on ? "border-[#F43F5E] bg-[#F43F5E] text-white" : "border-[#F3ECEA] bg-white text-[#1F1A1D]"
              }`}
            >
              <SoftIcon id={`${style.id}-${on ? "on" : "off"}`}>
                <Mark feature={tab} id={style.id} />
              </SoftIcon>
              {style.label}
            </button>
          );
        })}
      </div>
      {tab === "hair" || tab === "beard" ? (
        <div className="mt-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">Hair color</span>
          <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
            {HAIR_COLORS.map((color) => {
              const on = hairColor === color.id;
              const swatch = color.id === "auto" ? sampledSwatch : color.swatch;
              return (
                <button
                  key={color.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={color.label}
                  onClick={() => onHairColor(color.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold ${
                    on ? "border-[#F43F5E] bg-white text-[#1F1A1D]" : "border-[#F3ECEA] bg-white text-[#1F1A1D]/75"
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: swatch }} />
                  {color.label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center rounded-full bg-[#F43F5E] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white">
              Upload {tab === "hair" ? "hairstyle" : "beard"} PNG
              <input
                type="file"
                accept="image/png,image/webp,image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) onUploadPng(file);
                }}
              />
            </label>
            {customActive ? (
              <button type="button" onClick={onClearCustom} className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F43F5E]">
                Remove PNG
              </button>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-[#1F1A1D]/65">
            {tab === "hair"
              ? "Styles sit on the hairline. A transparent PNG snaps to the same line and takes the hair color."
              : "Styles follow the jaw and upper lip. A transparent PNG snaps to that jaw and takes the hair color."}
          </p>
        </div>
      ) : null}
      {tab === "retouch" ? (
        <label className="mt-4 block">
          <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em]">
            Retouch opacity
            <span className="tabular-nums font-medium tracking-normal text-[#1F1A1D]/70">{retouchOpacity}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={retouchOpacity}
            aria-label="Retouch opacity"
            onChange={(event) => onRetouchOpacity(Number(event.target.value))}
            className="mt-1 h-6 w-full"
          />
          <span className="text-[11px] text-[#1F1A1D]/65">Blends the retouched skin over the photo</span>
        </label>
      ) : null}
      {ready.length > 0 ? (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {ready.map((frame) => (
            <button
              key={frame.id}
              type="button"
              onClick={() => onChoose(tab, frame.id)}
              className={`h-16 w-12 shrink-0 overflow-hidden rounded-xl border ${
                selected === frame.id ? "border-[#F43F5E]" : "border-[#F3ECEA]"
              }`}
            >
              <img src={frame.src ?? ""} alt={frame.label} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
