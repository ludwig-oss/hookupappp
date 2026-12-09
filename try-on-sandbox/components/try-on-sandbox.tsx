"use client";

import { LoaderCircle, RotateCcw, Upload } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { ComparisonCard } from "@/components/comparison-card";
import { StudioPhoto } from "@/components/photo-layers";
import { RegionGuides } from "@/components/warped-photo";
import { MODEL_SRC } from "@/lib/photo-sources";
import {
  DEFAULT_FIT,
  ZERO_FEATURES,
  type FaceFeatures,
  type OutfitId,
  type Placement,
} from "@/lib/features";

const OUTFITS: { id: OutfitId; name: string }[] = [
  { id: "dress", name: "Olive linen dress" },
  { id: "jeans", name: "Blue jeans" },
  { id: "top", name: "White off-shoulder top" },
];

type GenerateResponse = {
  mode?: "mock" | "live";
  imageUrl?: string | null;
  prompt?: string;
  message?: string;
  error?: string;
};

async function fileToDataUrl(file: File) {
  try {
    const bitmap = await createImageBitmap(file);
    const maxEdge = 1024;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not read that photo.");
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.86);
  } catch {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read that photo."));
      reader.readAsDataURL(file);
    });
    return dataUrl;
  }
}

function Slider({
  label,
  value,
  min,
  max,
  hint,
  onChange,
  onActive,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  hint: string;
  onChange: (value: number) => void;
  onActive?: (active: boolean) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[#173138]">
        {label}
        <span className="tabular-nums font-medium tracking-normal text-[#173138]/70">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onPointerDown={() => onActive?.(true)}
        onPointerUp={() => onActive?.(false)}
        onPointerCancel={() => onActive?.(false)}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 h-6 w-full"
      />
      <span className="text-[11px] text-[#173138]/65">{hint}</span>
    </label>
  );
}

export function TryOnSandbox() {
  const fileRef = useRef<File | null>(null);
  const [index, setIndex] = useState(0);
  const [fits, setFits] = useState<Record<OutfitId, Placement>>(DEFAULT_FIT);
  const [features, setFeatures] = useState<FaceFeatures>(ZERO_FEATURES);
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [garments, setGarments] = useState<Partial<Record<OutfitId, string>>>({});
  const [studioUrl, setStudioUrl] = useState<string | null>(null);
  const [guides, setGuides] = useState(false);
  const [activeBand, setActiveBand] = useState<keyof FaceFeatures | null>(null);
  const [dropOver, setDropOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(
    "Demo mode is on. Slide outfits and face controls with no API key. Add FAL_KEY in try-on-sandbox/.env.local for a real studio base.",
  );
  const [prompt, setPrompt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const outfit = OUTFITS[index];
  const placement = fits[outfit.id];
  const displaySrc = studioUrl ?? uploadUrl;

  function cycle(step: 1 | -1) {
    setIndex((current) => (current + step + OUTFITS.length) % OUTFITS.length);
  }

  function setFeature(key: keyof FaceFeatures, value: number) {
    setFeatures((current) => ({ ...current, [key]: value }));
  }

  function setPlacement(next: Placement) {
    setFits((current) => ({ ...current, [outfit.id]: next }));
  }

  function usePhoto(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    fileRef.current = file;
    const url = URL.createObjectURL(file);
    setUploadUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return url;
    });
    setStudioUrl(null);
    setPrompt(null);
    setError(null);
    setNote("Photo loaded. Face sliders stay in the top 25%. Clothes stay on the torso from 28% to 90%.");
  }

  function useGarment(file: File) {
    const isPng = file.type === "image/png" || file.name.toLowerCase().endsWith(".png");
    if (!isPng) {
      setError("Upload a transparent PNG for the garment.");
      return;
    }
    const url = URL.createObjectURL(file);
    const slot = outfit.id;
    setGarments((current) => {
      const previous = current[slot];
      if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
      return { ...current, [slot]: url };
    });
    setError(null);
    setNote(`${outfit.name} is using your transparent PNG. It stays on the torso, below the face.`);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDropOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) usePhoto(file);
  }

  async function regenerate() {
    const file = fileRef.current;
    if (!file) {
      setError("Upload a photo first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const imageDataUrl = await fileToDataUrl(file);
      const response = await fetch("/api/generate-base", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl, ...features }),
      });
      const payload = (await response.json()) as GenerateResponse;
      if (!response.ok) {
        setError(payload.error ?? "Studio generation failed.");
        setPrompt(payload.prompt ?? null);
        return;
      }
      setPrompt(payload.prompt ?? null);
      if (payload.mode === "live" && payload.imageUrl) {
        setStudioUrl(payload.imageUrl);
        setFeatures(ZERO_FEATURES);
        setNote("Studio base generated with Fal. Sliders are reset so this photo is not warped a second time.");
      } else {
        setNote(payload.message ?? "Mock mode kept your uploaded photo on the card.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Studio generation failed.");
    } finally {
      setBusy(false);
    }
  }

  const yourBase = <StudioPhoto src={displaySrc} alt="Your look" features={features} />;
  const garmentSrc = garments[outfit.id] ?? null;

  return (
    <main className="min-h-screen bg-[#9BB2BA] text-[#173138]">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-6">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#173138]/70">Virtual try-on</p>
            <h1 className="text-2xl font-semibold tracking-tight">Studio sandbox</h1>
          </div>
          <p className="max-w-md text-sm leading-5 text-[#173138]/80">{note}</p>
        </header>

        <section className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-4">
          <div className="col-span-2 flex flex-wrap items-center justify-end gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#173138] shadow-sm">
              <Upload size={14} />
              Upload Your Photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) usePhoto(file);
                }}
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#173138] shadow-sm">
              <Upload size={14} />
              Upload Transparent Garment (.png)
              <input
                type="file"
                accept="image/png,.png"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) useGarment(file);
                }}
              />
            </label>
          </div>
          <ComparisonCard
            badge="Average"
            outfitId={outfit.id}
            garmentSrc={garmentSrc}
            placement={placement}
            onPlacement={setPlacement}
            onNext={() => cycle(1)}
            onPrev={() => cycle(-1)}
            base={<StudioPhoto src={MODEL_SRC} alt="Average model" />}
          />
          <div
            className={`min-w-0 rounded-2xl ${dropOver ? "ring-2 ring-white" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDropOver(true);
            }}
            onDragLeave={() => setDropOver(false)}
            onDrop={onDrop}
          >
            <ComparisonCard
              badge="Your Look"
              outfitId={outfit.id}
              garmentSrc={garmentSrc}
              placement={placement}
              onPlacement={setPlacement}
              onNext={() => cycle(1)}
              onPrev={() => cycle(-1)}
              base={yourBase}
              extra={
                <>
                  <RegionGuides active={activeBand} showAll={guides} />
                  {busy ? (
                    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#B5CAD1]/70 text-xs font-semibold uppercase tracking-[0.16em]">
                      <LoaderCircle className="mr-2 animate-spin" size={16} />
                      Generating
                    </div>
                  ) : null}
                </>
              }
            />
          </div>
        </section>

        <div className="mt-4 flex items-center justify-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em]">{outfit.name}</p>
          <div className="flex items-center gap-1.5">
            {OUTFITS.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                aria-label={item.name}
                onClick={() => setIndex(itemIndex)}
                className={
                  itemIndex === index ? "h-2 w-6 rounded-full bg-[#173138]" : "h-2 w-2 rounded-full bg-[#173138]/30"
                }
              />
            ))}
          </div>
        </div>

        <section className="mt-4 rounded-3xl bg-white/75 p-4 shadow-[0_10px_30px_rgba(23,49,56,0.08)] backdrop-blur-md sm:p-5">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">Facial structure</h2>
                <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
                  <input
                    type="checkbox"
                    checked={guides}
                    onChange={(event) => setGuides(event.target.checked)}
                    className="h-4 w-4 accent-[#173138]"
                  />
                  Region guides
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Slider
                  label="Eyebrows"
                  value={features.eyebrows}
                  min={-40}
                  max={40}
                  hint="Head only, top 25% of the frame"
                  onActive={(active) => setActiveBand(active ? "eyebrows" : null)}
                  onChange={(value) => setFeature("eyebrows", value)}
                />
                <Slider
                  label="Nose"
                  value={features.nose}
                  min={-40}
                  max={40}
                  hint="Narrower or wider"
                  onActive={(active) => setActiveBand(active ? "nose" : null)}
                  onChange={(value) => setFeature("nose", value)}
                />
                <Slider
                  label="Chin"
                  value={features.chin}
                  min={-40}
                  max={40}
                  hint="Shorter or longer"
                  onActive={(active) => setActiveBand(active ? "chin" : null)}
                  onChange={(value) => setFeature("chin", value)}
                />
                <Slider
                  label="Neck"
                  value={features.neck}
                  min={-40}
                  max={40}
                  hint="Shorter or longer"
                  onActive={(active) => setActiveBand(active ? "neck" : null)}
                  onChange={(value) => setFeature("neck", value)}
                />
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">Garment fit</h2>
                <button
                  type="button"
                  onClick={() => {
                    setFits(DEFAULT_FIT);
                    setFeatures(ZERO_FEATURES);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em]"
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Slider
                  label="Top %"
                  value={Math.round(placement.top)}
                  min={28}
                  max={80}
                  hint="Torso only, from 28% to 90%"
                  onChange={(value) => setPlacement({ ...placement, top: value })}
                />
                <Slider
                  label="Left %"
                  value={Math.round(placement.left)}
                  min={0}
                  max={70}
                  hint="Horizontal"
                  onChange={(value) => setPlacement({ ...placement, left: value })}
                />
                <Slider
                  label="Width %"
                  value={Math.round(placement.width)}
                  min={28}
                  max={90}
                  hint="Garment width"
                  onChange={(value) => setPlacement({ ...placement, width: value })}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={regenerate}
                  disabled={!uploadUrl || busy}
                  className="inline-flex items-center gap-2 rounded-full bg-[#173138] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white disabled:opacity-40"
                >
                  {busy ? <LoaderCircle className="animate-spin" size={14} /> : null}
                  Regenerate studio base
                </button>
                <p className="text-[11px] leading-4 text-[#173138]/70">
                  Drag a garment on either card. The green arrow or a swipe changes outfits.
                </p>
              </div>
              {error ? <p className="mt-3 text-sm text-[#7A2E2E]">{error}</p> : null}
              {prompt ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.14em]">
                    Studio prompt
                  </summary>
                  <p className="mt-2 text-xs leading-5 text-[#173138]/75">{prompt}</p>
                </details>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
