"use client";

import { ArrowRight, RotateCcw, Upload } from "lucide-react";
import { PiercingLayers } from "@/components/piercing-layers";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonBars, SkeletonCard } from "@/components/ui/skeleton";
import type { FaceSelection } from "@/lib/face-styles";
import type { Placement } from "@/lib/features";
import { PIERCING_OPTIONS, type PiercingItem, type PiercingKind } from "@/lib/piercings";

export type LookSuggestionResult = {
  imageUrl: string | null;
  title: string;
  tag: string;
  reasons: string[];
  selection: FaceSelection;
  message?: string;
};

export function LookSuggestion({
  photoSrc,
  suggestion,
  busy,
  piercings,
  piercingKind,
  onPiercingKind,
  onAddPiercing,
  onPiercingPlacement,
  onScan,
  onNext,
  onApply,
  onUpload,
}: {
  photoSrc: string | null;
  suggestion: LookSuggestionResult | null;
  busy: boolean;
  piercings: PiercingItem[];
  piercingKind: PiercingKind;
  onPiercingKind: (kind: PiercingKind) => void;
  onAddPiercing: (file: File) => void;
  onPiercingPlacement: (id: string, placement: Placement) => void;
  onScan: () => void;
  onNext: () => void;
  onApply: () => void;
  onUpload: () => void;
}) {
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <ConfirmButton
          marker="scan"
          onClick={onScan}
          disabled={!photoSrc || busy}
          className="inline-flex items-center gap-2 rounded-full bg-[#F43F5E] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.25)] hover:bg-[#FB7185] disabled:opacity-40"
        >
          {busy ? <SkeletonBars /> : null}
          Scan & Suggest Best Look
        </ConfirmButton>
        <button
          type="button"
          data-suggest-next
          onClick={onNext}
          disabled={!photoSrc || !suggestion || busy}
          className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#1F1A1D] shadow-sm disabled:opacity-40"
        >
          <RotateCcw size={14} />
          Next Suggestion
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F43F5E] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
          Upload your earrings / piercing
          <input
            type="file"
            accept="image/png,image/webp,image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onAddPiercing(file);
            }}
          />
        </label>
        <select
          aria-label="Piercing category"
          value={piercingKind}
          onChange={(event) => onPiercingKind(event.target.value as PiercingKind)}
          className="rounded-full border border-white bg-white px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em]"
        >
          {PIERCING_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="w-full text-center text-[11px] leading-4 text-[#1F1A1D]/65">
          Use a photo of the jewelry you own, preferably a transparent PNG. It lands on your face so you can drag it. The same piece stays in Face Studio and Outfit Studio.
        </p>
      </div>

      <div className="grid w-full grid-cols-1 items-center gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <article className="relative aspect-[3/5] overflow-hidden rounded-2xl border border-white bg-white shadow-[0_18px_40px_rgba(244,63,94,0.12)]">
          <span className="absolute left-3 top-3 z-10 rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1F1A1D] shadow-sm">
            Your Photo
          </span>
          {photoSrc ? (
            <img src={photoSrc} alt="Your photo" className="h-full w-full object-contain object-center" />
          ) : (
            <button
              type="button"
              onClick={onUpload}
              className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-[#F43F5E] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white"
            >
              <Upload size={15} />
              Upload Your Photo
            </button>
          )}
          {photoSrc && piercings.length ? <PiercingLayers items={piercings} onChange={onPiercingPlacement} /> : null}
        </article>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white bg-white text-[#F43F5E] shadow-[0_8px_24px_rgba(244,63,94,0.16)]" aria-hidden>
          <ArrowRight className="rotate-90 md:rotate-0" size={22} />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <article className="relative aspect-[3/5] overflow-hidden rounded-2xl border border-white bg-[#F3ECEA] shadow-[0_18px_40px_rgba(244,63,94,0.14)]">
            <span className="absolute left-3 top-3 z-10 rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1F1A1D] shadow-sm">
              AI Suggestion
            </span>
            {busy ? <SkeletonCard label="Scanning a look" /> : null}
            {suggestion?.imageUrl ? (
              <img src={suggestion.imageUrl} alt={suggestion.title} className="h-full w-full object-contain object-center" />
            ) : (
              <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 text-center text-sm leading-5 text-[#1F1A1D]/70">
                {suggestion
                  ? suggestion.message ?? "This look is planned."
                  : photoSrc
                    ? "Tap Scan & Suggest Best Look. Hair, beard, and brows are drawn on your photo here."
                    : "Upload a photo, then tap Scan & Suggest Best Look."}
              </p>
            )}
            {suggestion?.imageUrl && piercings.length ? <PiercingLayers items={piercings} onChange={onPiercingPlacement} /> : null}
            {suggestion?.tag ? (
              <p data-look-tag className="absolute inset-x-3 bottom-3 z-10 rounded-full bg-white/92 px-3 py-2 text-center text-[11px] font-semibold leading-4 text-[#1F1A1D] shadow-sm">
                {suggestion.tag}
              </p>
            ) : null}
          </article>
          {suggestion?.reasons?.length ? (
            <ul className="space-y-1 px-1 text-sm leading-5 text-[#1F1A1D]/80">
              {suggestion.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}
          <ConfirmButton
            marker="apply"
            onClick={onApply}
            disabled={!suggestion?.imageUrl}
            className="rounded-full bg-[#F43F5E] px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.25)] hover:bg-[#FB7185] disabled:opacity-40"
          >
            Use This Look With My Outfits
          </ConfirmButton>
        </div>
      </div>
    </section>
  );
}
