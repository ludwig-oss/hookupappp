"use client";

import { Dice5, RotateCcw, Sparkles, Upload } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { LookCard, OutfitPieceCard, type LookPiece } from "@/components/comparison-card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SoftIcon } from "@/components/ui/soft-icon";
import { SkeletonBars } from "@/components/ui/skeleton";
import { buzz } from "@/lib/haptic";
import { FaceBase } from "@/components/face-base";
import { FaceStudio } from "@/components/face-studio";
import { LookSuggestion, type LookSuggestionResult } from "@/components/look-suggestion";
import { PiercingLayers } from "@/components/piercing-layers";
import { canvasFromUrl, detectFacePoints } from "@/lib/face-landmarker";
import {
  ORIGINAL_FACE,
  faceKey,
  stylesFor,
  topReelStyles,
  variantKey,
  type FaceFeature,
  type FaceSelection,
  type HairColorId,
} from "@/lib/face-styles";
import { loadGroomingImage, sampleHairColor, type GroomingDraw } from "@/lib/grooming";
import { prepareFaceMesh, renderLocalFace, type TrackedFace } from "@/lib/face-warp";
import { clamp, type Placement } from "@/lib/features";
import { LOOK_TITLES, LOOK_VARIANTS, fallbackAnalysis, lookTag, reasonsFor, selectionFor, type LookAnalysis, type LookVariant } from "@/lib/look-suggestions";
import { piercingPlacement, type PiercingItem, type PiercingKind, PIERCING_OPTIONS } from "@/lib/piercings";
import { removeLightBackground } from "@/lib/remove-background";
import {
  LAYER_IDS,
  LAYER_LABEL,
  applyWear,
  detectLayer,
  initialFits,
  optionsFor,
  shuffleLook,
  zoneFor,
  type LayerId,
  type UploadItem,
} from "@/lib/wardrobe";

type GenerateResponse = {
  mode?: "mock" | "live" | "original";
  imageUrl?: string | null;
  prompt?: string;
  message?: string;
  error?: string;
};

type CategoryChoice = "auto" | LayerId;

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
      <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1F1A1D]">
        {label}
        <span className="tabular-nums font-medium tracking-normal text-[#1F1A1D]/70">{value}</span>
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
      <span className="text-[11px] text-[#1F1A1D]/65">{hint}</span>
    </label>
  );
}

const emptyUploads = () => Object.fromEntries(LAYER_IDS.map((layer) => [layer, [] as UploadItem[]])) as Record<LayerId, UploadItem[]>;
const zeroNonce = () => Object.fromEntries(LAYER_IDS.map((layer) => [layer, 0])) as Record<LayerId, number>;

export function TryOnSandbox({
  initialPhotoUrl = null,
  seedGarmentUrls = [],
}: {
  initialPhotoUrl?: string | null;
  seedGarmentUrls?: string[];
} = {}) {
  const fileRef = useRef<File | null>(null);
  const explicitCategory = useRef(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const garmentInputRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<LayerId>("top");
  const [worn, setWorn] = useState<Partial<Record<LayerId, number>>>({});
  const [slideDir, setSlideDir] = useState<Partial<Record<LayerId, 1 | -1>>>({});
  const [fits, setFits] = useState<Record<LayerId, Placement>>(initialFits);
  const [uploads, setUploads] = useState<Record<LayerId, UploadItem[]>>(emptyUploads);
  const [nonce, setNonce] = useState<Record<LayerId, number>>(zeroNonce);
  const [stagger, setStagger] = useState<Partial<Record<LayerId, number>>>({});
  const [categoryChoice, setCategoryChoice] = useState<CategoryChoice>("auto");
  const [lastUpload, setLastUpload] = useState<{ layer: LayerId; id: string } | null>(null);
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [studioUrl, setStudioUrl] = useState<string | null>(null);
  const [faceTab, setFaceTab] = useState<FaceFeature>("hair");
  const [faceSelection, setFaceSelection] = useState<FaceSelection>(ORIGINAL_FACE);
  const [faceVariants, setFaceVariants] = useState<Record<string, string>>({});
  const [activeFaceUrl, setActiveFaceUrl] = useState<string | null>(null);
  const [retouchUrl, setRetouchUrl] = useState<string | null>(null);
  const [retouchOpacity, setRetouchOpacity] = useState(100);
  const [morphLabel, setMorphLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [facePending, setFacePending] = useState<string[]>([]);
  const [holdOriginal, setHoldOriginal] = useState(false);
  const [studioMode, setStudioMode] = useState<"outfit" | "face" | "suggest">("outfit");
  const [piercings, setPiercings] = useState<PiercingItem[]>([]);
  const [piercingKind, setPiercingKind] = useState<PiercingKind>("earrings");
  const piercingInputRef = useRef<HTMLInputElement>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<LookSuggestionResult | null>(null);
  const [lookAnalysis, setLookAnalysis] = useState<LookAnalysis | null>(null);
  const lookStep = useRef(0);
  const faceVariantsRef = useRef<Record<string, string>>({});
  const activeFaceRef = useRef<string | null>(null);
  const trackedRef = useRef<TrackedFace | null>(null);
  const paintCache = useRef<{ key: string; warped: HTMLCanvasElement; smoothKey: string; smooth: HTMLCanvasElement | null } | null>(null);
  const mapToken = useRef(0);
  const paintToken = useRef(0);
  const shaping = useRef(0);
  const queuedFace = useRef<FaceSelection | null>(null);
  const [hairColor, setHairColor] = useState<HairColorId>("auto");
  const [sampledSwatch, setSampledSwatch] = useState("#3A2A22");
  const [customHair, setCustomHair] = useState(false);
  const [customBeard, setCustomBeard] = useState(false);
  const hairColorRef = useRef<HairColorId>("auto");
  const customHairRef = useRef<CanvasImageSource | null>(null);
  const customBeardRef = useRef<CanvasImageSource | null>(null);
  const customToken = useRef(0);
  const selectionRef = useRef(faceSelection);
  hairColorRef.current = hairColor;
  selectionRef.current = faceSelection;
  faceVariantsRef.current = faceVariants;
  activeFaceRef.current = activeFaceUrl;
  const [dropOver, setDropOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState<"photo" | "garment" | null>(null);
  const [note, setNote] = useState("Upload a photo, then dress the look one layer at a time or hit Dress Me Up.");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const displaySrc = studioUrl ?? uploadUrl;
  const activeOptions = optionsFor(active, uploads[active]);
  const activeIndex = worn[active];
  const activePiece = activeIndex == null ? activeOptions[0] : (activeOptions[activeIndex] ?? activeOptions[0]);
  const placement = fits[active];
  const baseFit = zoneFor(active, activePiece).placement;
  const widthPercent = clamp(Math.round((placement.width / baseFit.width) * 100), 50, 180);
  const heightPercent = clamp(Math.round((placement.height / baseFit.height) * 100), 50, 180);

  function bump(layer: LayerId) {
    setNonce((current) => ({ ...current, [layer]: current[layer] + 1 }));
  }

  function setPlacement(layer: LayerId, next: Placement) {
    setFits((current) => ({ ...current, [layer]: next }));
  }

  function replaceUrl(previous: string | null, next: string | null) {
    if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
    return next;
  }

  function cycleLayer(layer: LayerId, step: 1 | -1 = 1) {
    const options = optionsFor(layer, uploads[layer]);
    const current = worn[layer];
    const nextIndex = current == null ? 0 : (current + step + options.length) % options.length;
    const piece = options[nextIndex];
    setWorn((prev) => applyWear(prev, layer, nextIndex));
    setFits((prev) => ({ ...prev, [layer]: zoneFor(layer, piece).placement }));
    setStagger((prev) => ({ ...prev, [layer]: 0 }));
    setSlideDir((prev) => ({ ...prev, [layer]: step }));
    bump(layer);
    setActive(layer);
    setNote(`${layer === "dress" ? "Full outfit" : LAYER_LABEL[layer]} · ${piece.label}. The other layers stay where they are.`);
  }

  function shuffle() {
    buzz("success");
    const look = shuffleLook(uploads);
    setWorn(look.worn);
    setFits((current) => ({ ...current, ...look.placements }));
    setStagger(look.delay);
    setNonce((current) => {
      const next = { ...current };
      for (const layer of LAYER_IDS) next[layer] += 1;
      return next;
    });
    setActive(look.focus);
    setNote(look.label);
  }

  function wearUpload(layer: LayerId, item: UploadItem, list: UploadItem[]) {
    const index = optionsFor(layer, list).findIndex((piece) => piece.key === item.id);
    const piece = optionsFor(layer, list)[index];
    setUploads((current) => ({ ...current, [layer]: list }));
    setWorn((current) => applyWear(current, layer, index));
    setFits((current) => ({ ...current, [layer]: zoneFor(layer, piece).placement }));
    setStagger((current) => ({ ...current, [layer]: 0 }));
    bump(layer);
    setActive(layer);
    setLastUpload({ layer, id: item.id });
  }

  async function usePhoto(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    setPreparing("photo");
    setError(null);
    try {
      const url = await removeLightBackground(file);
      fileRef.current = file;
      setUploadUrl((previous) => replaceUrl(previous, url));
      setStudioUrl(null);
      setPrompt(null);
      setFaceVariants({});
      faceVariantsRef.current = {};
      setRetouchUrl(null);
      setActiveFaceUrl(null);
      setFaceSelection(ORIGINAL_FACE);
      selectionRef.current = ORIGINAL_FACE;
      trackedRef.current = null;
      paintCache.current = null;
      resetGrooming();
      setSuggestion(null);
      setLookAnalysis(null);
      lookStep.current = 0;
      setNote("Photo background removed. Mapping the face on this device.");
      buzz("success");
      void mapFace(url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove that background.");
    } finally {
      setPreparing(null);
    }
  }

  async function useGarment(file: File, forceLayer?: LayerId) {
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    setPreparing("garment");
    setError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      const manual = Boolean(forceLayer) || (explicitCategory.current && categoryChoice !== "auto");
      const layer = forceLayer ?? (manual ? (categoryChoice as LayerId) : null);
      const detected = layer
        ? {
            layer,
            mode: layer === "bag" && /crossbody/i.test(file.name) ? ("crossbody" as const) : undefined,
          }
        : detectLayer(file.name, size.width, size.height);
      const url = await removeLightBackground(file);
      const item: UploadItem = {
        id: `${detected.layer}-${Date.now()}`,
        url,
        label: file.name.replace(/\.[^.]+$/, "") || LAYER_LABEL[detected.layer],
        mode: detected.mode,
      };
      const list = [...uploads[detected.layer], item];
      wearUpload(detected.layer, item, list);
      if (manual) explicitCategory.current = true;
      else {
        explicitCategory.current = false;
        setCategoryChoice("auto");
      }
      if (forceLayer) {
        explicitCategory.current = true;
        setCategoryChoice(forceLayer);
      }
      const how = manual ? "Placed" : "Auto-detected";
      buzz("success");
      setNote(
        detected.layer === "earrings"
          ? "Earrings are on your look. White is cut out. Drag them onto an ear, or pull the handles to resize. Your photo stays."
          : `${how} as ${LAYER_LABEL[detected.layer].toLowerCase()} and snapped to that zone. Pick another category if it should move.`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove that background.");
    } finally {
      setPreparing(null);
    }
  }

  const photoAction = useRef<(file: File) => Promise<void>>(async () => undefined);
  const garmentAction = useRef<(file: File) => Promise<void>>(async () => undefined);
  photoAction.current = usePhoto;
  garmentAction.current = useGarment;
  const seededPhoto = useRef(false);
  const seededGarments = useRef(false);

  useEffect(() => {
    if (seededPhoto.current) return;
    const query = new URLSearchParams(window.location.search).get("photo");
    const photo = initialPhotoUrl || query;
    if (!photo) return;
    seededPhoto.current = true;
    void fetch(photo)
      .then((response) => response.blob())
      .then((blob) => photoAction.current(new File([blob], "profile.jpg", { type: blob.type || "image/jpeg" })))
      .catch(() => setNote("Could not load the profile photo. Upload one instead."));
  }, [initialPhotoUrl]);

  useEffect(() => {
    if (seededGarments.current || seedGarmentUrls.length === 0) return;
    seededGarments.current = true;
    const urls = seedGarmentUrls;
    void (async () => {
      for (let index = 0; index < urls.length; index += 1) {
        try {
          const blob = await fetch(urls[index]).then((response) => response.blob());
          await garmentAction.current(new File([blob], `wardrobe-${index}.png`, { type: blob.type || "image/png" }));
          await new Promise((resolve) => window.setTimeout(resolve, 40));
        } catch {
          /* skip a wardrobe item that cannot be read */
        }
      }
    })();
  }, [seedGarmentUrls]);

  function chooseCategory(to: LayerId) {
    setCategoryChoice(to);
    setActive(to);
    if (to === "dress" || to === "jacket" || to === "top" || to === "bottoms") {
      setWorn((prev) => applyWear(prev, to, prev[to] ?? 0));
      setSlideDir((prev) => ({ ...prev, [to]: 1 }));
    }
  }

  function moveLastUpload(to: LayerId) {
    if (!lastUpload || lastUpload.layer === to) {
      chooseCategory(to);
      return;
    }
    const from = lastUpload.layer;
    const item = uploads[from].find((entry) => entry.id === lastUpload.id);
    if (!item) {
      chooseCategory(to);
      return;
    }
    const fromList = uploads[from].filter((entry) => entry.id !== item.id);
    const moved = { ...item, mode: to === "bag" ? item.mode ?? "hand" : undefined };
    const toList = [...uploads[to], moved];
    const fromIndex = worn[from];
    const removedAt = optionsFor(from, uploads[from]).findIndex((piece) => piece.key === item.id);
    setUploads((current) => ({ ...current, [from]: fromList, [to]: toList }));
    setWorn((current) => {
      const next = { ...current };
      if (fromIndex != null && fromIndex === removedAt) delete next[from];
      else if (fromIndex != null && fromIndex > removedAt) next[from] = fromIndex - 1;
      return applyWear(next, to, optionsFor(to, toList).findIndex((piece) => piece.key === item.id));
    });
    const piece = optionsFor(to, toList).find((entry) => entry.key === item.id)!;
    setFits((current) => ({ ...current, [to]: zoneFor(to, piece).placement }));
    bump(from);
    bump(to);
    setActive(to);
    setCategoryChoice(to);
    setLastUpload({ layer: to, id: item.id });
    setNote(`Moved to ${LAYER_LABEL[to].toLowerCase()} and snapped onto that zone.`);
  }

  function onCategoryChange(value: CategoryChoice) {
    if (value === "auto") {
      explicitCategory.current = false;
      setCategoryChoice("auto");
      setNote("The next upload will be detected from its name and shape.");
      return;
    }
    explicitCategory.current = true;
    moveLastUpload(value);
  }

  function clearPhoto() {
    if (photoInputRef.current) photoInputRef.current.value = "";
    setUploadUrl((previous) => replaceUrl(previous, null));
    setStudioUrl(null);
    fileRef.current = null;
    setPrompt(null);
    setFaceVariants({});
    faceVariantsRef.current = {};
    setRetouchUrl(null);
    setRetouchOpacity(0);
    setActiveFaceUrl(null);
    setFaceSelection(ORIGINAL_FACE);
    selectionRef.current = ORIGINAL_FACE;
    trackedRef.current = null;
    paintCache.current = null;
    resetGrooming();
    mapToken.current += 1;
    setSuggestion(null);
    setLookAnalysis(null);
    lookStep.current = 0;
    setNote("Photo cleared. Upload another one whenever you want.");
  }

  function clearGarment() {
    if (garmentInputRef.current) garmentInputRef.current.value = "";
    const index = worn[active];
    if (index == null) return;
    const piece = activeOptions[index];
    const upload = uploads[active].find((item) => item.id === piece?.key);
    if (upload) {
      URL.revokeObjectURL(upload.url);
      const list = uploads[active].filter((item) => item.id !== upload.id);
      setUploads((current) => ({ ...current, [active]: list }));
      const fallback = Math.max(0, optionsFor(active, list).length - 1);
      setWorn((current) => ({ ...current, [active]: Math.min(index, fallback) }));
      if (lastUpload?.id === upload.id) setLastUpload(null);
      bump(active);
      setNote(`${LAYER_LABEL[active]} upload removed.`);
      return;
    }
    setWorn((current) => {
      const next = { ...current };
      delete next[active];
      return next;
    });
    bump(active);
    setNote(`${LAYER_LABEL[active]} taken off. The other layers stay.`);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDropOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void usePhoto(file);
  }

  async function currentBaseDataUrl() {
    if (fileRef.current && !studioUrl) return fileToDataUrl(fileRef.current);
    const src = studioUrl ?? uploadUrl;
    if (!src) throw new Error("Upload a photo first.");
    const response = await fetch(src);
    const blob = await response.blob();
    return fileToDataUrl(new File([blob], "base.png", { type: blob.type || "image/png" }));
  }

  function hasPhoto() {
    return Boolean(fileRef.current || uploadUrl || studioUrl);
  }

  async function sourceImage() {
    const current = activeFaceRef.current;
    if (current && /^https?:/i.test(current)) return current;
    return currentBaseDataUrl();
  }

  async function mapFace(url: string) {
    const token = ++mapToken.current;
    setMorphLabel("Reading face...");
    setFacePending(["track"]);
    try {
      const canvas = await canvasFromUrl(url);
      const points = await detectFacePoints(canvas);
      if (token !== mapToken.current) return;
      trackedRef.current = prepareFaceMesh(canvas, points);
      paintCache.current = null;
      const sampled = sampleHairColor(canvas, points);
      setSampledSwatch(`rgb(${Math.round(sampled[0])}, ${Math.round(sampled[1])}, ${Math.round(sampled[2])})`);
      setToast(null);
      setError(null);
      setNote("Face mapped on this device. Hair, beard, brows, eyes, nose, jaw, and skin update locally.");
      const queued = queuedFace.current;
      queuedFace.current = null;
      if (queued) await paintSelection(queued);
    } catch (reason) {
      if (token !== mapToken.current) return;
      const message = reason instanceof Error ? reason.message : "Could not read that face.";
      setToast(message);
      setError(message);
      setNote(message);
    } finally {
      if (token === mapToken.current) {
        setFacePending((current) => current.filter((item) => item !== "track"));
        if (shaping.current === 0) setMorphLabel(null);
      }
    }
  }

  function resetGrooming() {
    customHairRef.current = null;
    customBeardRef.current = null;
    customToken.current += 1;
    hairColorRef.current = "auto";
    setHairColor("auto");
    setCustomHair(false);
    setCustomBeard(false);
  }

  function groomingDraw(): GroomingDraw {
    return { color: hairColorRef.current, hairImage: customHairRef.current, beardImage: customBeardRef.current };
  }

  function chooseHairColor(id: HairColorId) {
    hairColorRef.current = id;
    setHairColor(id);
    customToken.current += 1;
    if (!trackedRef.current) return;
    void paintSelection(selectionRef.current);
  }

  function clearCustomGrooming() {
    if (faceTab === "hair") {
      customHairRef.current = null;
      setCustomHair(false);
    } else {
      customBeardRef.current = null;
      setCustomBeard(false);
    }
    customToken.current += 1;
    if (trackedRef.current) void paintSelection(selectionRef.current);
  }

  async function addGroomingFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setToast("Choose an image file.");
      return;
    }
    if (faceTab !== "hair" && faceTab !== "beard") return;
    try {
      const image = await loadGroomingImage(file);
      if (faceTab === "hair") {
        customHairRef.current = image;
        setCustomHair(true);
      } else {
        customBeardRef.current = image;
        setCustomBeard(true);
      }
      customToken.current += 1;
      if (!trackedRef.current) {
        queuedFace.current = selectionRef.current;
        setNote("Reading the face, then this snaps on.");
        return;
      }
      await paintSelection(selectionRef.current);
      setNote(faceTab === "hair" ? "Hairstyle snapped to the hairline." : "Beard snapped to the jaw and upper lip.");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not read that PNG.";
      setToast(message);
      setError(message);
    }
  }

  async function paintSelection(selection: FaceSelection) {
    const tracked = trackedRef.current;
    if (!tracked) return;
    const token = ++paintToken.current;
    shaping.current += 1;
    const geometry = selection.eyebrows !== "original" || selection.eyes !== "original" || selection.nose !== "original" || selection.chin !== "original";
    const retouch = selection.retouch !== "original";
    const groomingOn = selection.hair !== "original" || selection.beard !== "original" || Boolean(customHairRef.current || customBeardRef.current);
    if (!geometry && !retouch && !groomingOn) {
      shaping.current = Math.max(0, shaping.current - 1);
      setActiveFaceUrl((previous) => replaceUrl(previous, null));
      setRetouchUrl((previous) => replaceUrl(previous, null));
      setRetouchOpacity(0);
      setMorphLabel(null);
      setNote("Original photo. Clothes and piercings stay put.");
      return;
    }
    const label = stylesFor(faceTab).find((style) => style.id === selection[faceTab])?.label ?? "edit";
    setMorphLabel(`Shaping ${label}...`);
    setFacePending(["shape"]);
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    try {
      const draw = groomingDraw();
      const key = `${selection.hair}|${selection.beard}|${draw.color}|${customToken.current}|${selection.eyebrows}|${selection.eyes}|${selection.nose}|${selection.chin}`;
      let cache = paintCache.current;
      if (!cache || cache.key !== key) {
        const rendered = renderLocalFace(tracked, { ...selection, retouch: "original" }, draw);
        cache = { key, warped: rendered.canvas, smoothKey: "", smooth: null };
        paintCache.current = cache;
      }
      if (retouch) {
        const smoothKey = `${key}|${selection.retouch}`;
        if (cache.smoothKey !== smoothKey || !cache.smooth) {
          cache.smooth = renderLocalFace(tracked, selection, draw).smoothed;
          cache.smoothKey = smoothKey;
        }
      }
      if (token !== paintToken.current) return;
      if (geometry || groomingOn) {
        const url = await canvasToBlobUrl(cache.warped);
        if (token !== paintToken.current) {
          URL.revokeObjectURL(url);
          return;
        }
        setActiveFaceUrl((previous) => replaceUrl(previous, url));
      } else {
        setActiveFaceUrl((previous) => replaceUrl(previous, null));
      }
      if (retouch && cache.smooth) {
        const url = await canvasToBlobUrl(cache.smooth);
        if (token !== paintToken.current) {
          URL.revokeObjectURL(url);
          return;
        }
        setRetouchUrl((previous) => replaceUrl(previous, url));
        setRetouchOpacity((value) => (value > 0 ? value : 100));
      } else {
        setRetouchUrl((previous) => replaceUrl(previous, null));
        setRetouchOpacity(0);
      }
      setToast(null);
      setError(null);
      setNote(`${label} is on the portrait. Clothes and piercings stay put.`);
    } catch (reason) {
      if (token !== paintToken.current) return;
      const message = reason instanceof Error ? reason.message : "Could not edit that photo.";
      setToast(message);
      setError(message);
      setNote(message);
    } finally {
      shaping.current = Math.max(0, shaping.current - 1);
      if (token === paintToken.current) {
        setFacePending((current) => current.filter((item) => item !== "shape"));
        if (shaping.current === 0) setMorphLabel(null);
      }
    }
  }

  function chooseFace(feature: FaceFeature, id: string) {
    if (!hasPhoto()) {
      setToast("Upload a photo first.");
      setError("Upload a photo first.");
      return;
    }
    const next = { ...selectionRef.current, [feature]: id } as FaceSelection;
    selectionRef.current = next;
    setFaceSelection(next);
    if (feature === "hair") {
      customHairRef.current = null;
      setCustomHair(false);
      customToken.current += 1;
    }
    if (feature === "beard") {
      customBeardRef.current = null;
      setCustomBeard(false);
      customToken.current += 1;
    }
    if (!trackedRef.current) {
      queuedFace.current = next;
      setMorphLabel("Reading face...");
      setNote("Reading the face, then this edit applies.");
      return;
    }
    void paintSelection(next);
  }

  function stepReel(direction: 1 | -1) {
    const styles = topReelStyles(faceTab);
    if (!styles.length) return;
    const current = selectionRef.current[faceTab];
    const found = styles.findIndex((style) => style.id === current);
    const index = found < 0 ? (direction > 0 ? -1 : 0) : found;
    const next = styles[(index + direction + styles.length) % styles.length];
    chooseFace(faceTab, next.id);
  }

  function canvasToBlobUrl(canvas: HTMLCanvasElement) {
    return new Promise<string>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) reject(new Error("Could not draw that edit."));
        else resolve(URL.createObjectURL(blob));
      }, "image/png");
    });
  }

  function generateReel() {
    if (!hasPhoto()) {
      setToast("Upload a photo first.");
      setError("Upload a photo first.");
      return;
    }
    const tracked = trackedRef.current;
    if (!tracked) {
      setNote("Reading the face, then the reel applies.");
      return;
    }
    const styles = topReelStyles(faceTab);
    const next = { ...faceVariantsRef.current };
    for (const style of styles) {
      const selection = { ...ORIGINAL_FACE, [faceTab]: style.id } as FaceSelection;
      const rendered = renderLocalFace(tracked, selection, { color: hairColorRef.current, hairImage: null, beardImage: null });
      const source = rendered.smoothed ?? rendered.canvas;
      const thumb = document.createElement("canvas");
      thumb.width = 120;
      thumb.height = Math.max(1, Math.round((source.height / source.width) * 120));
      thumb.getContext("2d")?.drawImage(source, 0, 0, thumb.width, thumb.height);
      next[variantKey(faceTab, style.id)] = thumb.toDataURL("image/jpeg", 0.72);
    }
    faceVariantsRef.current = next;
    setFaceVariants(next);
    setNote("Reel looks are ready. Clothes and piercings stay put.");
    chooseFace(faceTab, styles[0].id);
  }

  async function addPiercing(file: File) {
    if (!file.type.startsWith("image/")) {
      setToast("Choose an image file.");
      return;
    }
    try {
      const url = await removeLightBackground(file);
      const item: PiercingItem = {
        id: `${piercingKind}-${Date.now()}`,
        kind: piercingKind,
        src: url,
        placement: piercingPlacement(piercingKind),
      };
      setPiercings((current) => [...current, item]);
      setNote("Piercing added. Drag it onto the face. It stays in Outfit Studio.");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not remove that background.";
      setToast(message);
      setError(message);
    }
  }

  function movePiercing(id: string, placement: Placement) {
    setPiercings((current) => current.map((item) => (item.id === id ? { ...item, placement } : item)));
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
        body: JSON.stringify({ imageDataUrl }),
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
        setFaceVariants({});
        faceVariantsRef.current = {};
        setRetouchUrl(null);
        setRetouchOpacity(0);
        setActiveFaceUrl(null);
        setFaceSelection(ORIGINAL_FACE);
        selectionRef.current = ORIGINAL_FACE;
        trackedRef.current = null;
        paintCache.current = null;
        resetGrooming();
        void mapFace(payload.imageUrl);
        setSuggestion(null);
        setLookAnalysis(null);
        lookStep.current = 0;
        setNote("Studio base generated. Worn clothes were left in place.");
      } else {
        setNote(payload.message ?? "Mock mode kept your uploaded photo on the card.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Studio generation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function previewSelection(selection: FaceSelection) {
    let tracked = trackedRef.current;
    if (!tracked) {
      const src = uploadUrl ?? studioUrl;
      if (!src) return null;
      const canvas = await canvasFromUrl(src);
      const points = await detectFacePoints(canvas);
      tracked = prepareFaceMesh(canvas, points);
      trackedRef.current = tracked;
    }
    return canvasToBlobUrl(renderLocalFace(tracked, selection, groomingDraw()).canvas);
  }

  async function requestSuggestion(variant: LookVariant) {
    if (!fileRef.current && !uploadUrl && !studioUrl) {
      setError("Upload a photo first.");
      setNote("Upload a photo, then pick a look. Nothing is drawn until that photo is here.");
      return;
    }
    setSuggesting(true);
    setError(null);
    try {
      let analysis = variant === "best" ? null : lookAnalysis;
      let selection = analysis ? selectionFor(variant, analysis) : null;
      let title = LOOK_TITLES[variant];
      let tag = selection ? lookTag(selection) : "";
      let reasons = selection && analysis ? reasonsFor(variant, selection, analysis) : [];
      let message = "Drawn on your photo on this device.";
      try {
        const imageDataUrl = await currentBaseDataUrl();
        const response = await fetch("/api/sandbox-suggest-look", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageDataUrl, variant, analysis: variant === "best" ? null : lookAnalysis }),
        });
        const payload = (await response.json()) as LookSuggestionResult & {
          error?: string;
          analysis?: LookAnalysis;
          message?: string;
        };
        if (response.ok && payload.selection) {
          analysis = payload.analysis ?? analysis;
          selection = payload.selection;
          title = payload.title || title;
          tag = payload.tag || tag;
          reasons = payload.reasons ?? reasons;
          if (payload.imageUrl) {
            if (analysis) setLookAnalysis(analysis);
            setSuggestion({
              imageUrl: payload.imageUrl,
              title,
              tag,
              reasons,
              selection,
              message: payload.message,
            });
            setNote(payload.message ?? `${title} is ready. Clothes stay where you left them.`);
            return;
          }
        }
      } catch {
        /* draw the look here if the suggestion service is unavailable */
      }
      if (!selection) {
        const planned = analysis ?? fallbackAnalysis();
        analysis = planned;
        selection = selectionFor(variant, planned);
        tag = lookTag(selection);
        reasons = reasonsFor(variant, selection, planned);
      }
      const imageUrl = await previewSelection(selection);
      if (!imageUrl) throw new Error("Could not draw that look on the photo.");
      if (analysis) setLookAnalysis(analysis);
      setSuggestion({ imageUrl, title, tag, reasons, selection, message });
      setPrompt(null);
      setNote(`${title} is on the photo. Clothes stay where you left them.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Suggestion failed.");
    } finally {
      setSuggesting(false);
    }
  }

  function scanBestLook() {
    lookStep.current = 0;
    void requestSuggestion("best");
  }

  function nextSuggestion() {
    lookStep.current = (lookStep.current + 1) % LOOK_VARIANTS.length;
    if (lookStep.current === 0) lookStep.current = 1;
    void requestSuggestion(LOOK_VARIANTS[lookStep.current]);
  }

  function applySuggestion() {
    if (!suggestion?.imageUrl || !suggestion.selection) return;
    const key = faceKey(suggestion.selection);
    faceVariantsRef.current = { ...faceVariantsRef.current, [key]: suggestion.imageUrl };
    setFaceVariants(faceVariantsRef.current);
    selectionRef.current = suggestion.selection;
    setFaceSelection(suggestion.selection);
    setActiveFaceUrl(suggestion.imageUrl);
    setStudioMode("outfit");
    setNote(`${suggestion.title} is on your photo. Every worn piece stays locked.`);
  }

  const pieces: LookPiece[] = LAYER_IDS.flatMap((layer) => {
    const index = worn[layer];
    if (index == null) return [];
    const options = optionsFor(layer, uploads[layer]);
    const piece = options[index] ?? options[0];
    if (!piece) return [];
    return [
      {
        layer,
        key: `${layer}:${piece.key}:${nonce[layer]}`,
        variantKey: piece.key,
        src: piece.src,
        placement: fits[layer],
        base: zoneFor(layer, piece).placement,
        z: zoneFor(layer, piece).z,
        delay: stagger[layer] ?? 0,
        direction: slideDir[layer] ?? 1,
      },
    ];
  });

  const yourBase = (
    <FaceBase
      originalSrc={displaySrc}
      variationSrc={activeFaceUrl}
      holdOriginal={holdOriginal}
      retouchSrc={retouchUrl}
      retouchOpacity={retouchOpacity / 100}
    />
  );
  const reelFrames = topReelStyles(faceTab).map((style) => ({
    id: style.id,
    label: style.label,
    src: faceVariants[variantKey(faceTab, style.id)] || null,
  }));

  return (
    <main className="min-h-screen bg-[#FAF6F5] text-[#1F1A1D]">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-6">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F43F5E]">Virtual try-on</p>
            <h1 className="text-2xl font-semibold tracking-tight">Date look</h1>
          </div>
          <p className="max-w-md text-sm leading-5 text-[#1F1A1D]/80">{note}</p>
        </header>

        {toast ? (
          <div role="status" data-toast className="fixed inset-x-4 top-4 z-[80] mx-auto flex max-w-lg items-start justify-between gap-3 rounded-2xl bg-[#9F1239] px-4 py-3 text-sm text-white shadow-lg">
            <p>{toast}</p>
            <button type="button" aria-label="Dismiss error" onClick={() => setToast(null)} className="font-semibold">
              Close
            </button>
          </div>
        ) : null}

        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload Your Photo"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void usePhoto(file);
          }}
        />
        <div className="-mx-4 mb-4 flex gap-1 overflow-x-auto px-4">
          <div className="mx-auto grid min-w-full max-w-lg grid-cols-3 rounded-full bg-[#F3ECEA] p-1">
            {(
              [
                ["outfit", "Outfit Studio"],
                ["face", "Face Studio"],
                ["suggest", "AI Suggestions"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-mode={id}
                aria-pressed={studioMode === id}
                onClick={() => setStudioMode(id)}
                className={`rounded-full px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                  studioMode === id ? "bg-white text-[#F43F5E] shadow-sm" : "text-[#1F1A1D]/70"
                }`}
              >
                <SoftIcon id={studioMode === id ? `${id}-on` : `${id}-off`}>{label}</SoftIcon>
              </button>
            ))}
          </div>
        </div>

        {studioMode === "suggest" ? (
          <div className="mx-auto mb-3 flex w-full max-w-4xl justify-center">
            <button type="button" onClick={() => setStudioMode("face")} className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F43F5E]">
              Back to Face Studio
            </button>
          </div>
        ) : null}
        {studioMode === "suggest" ? (
          <LookSuggestion
            photoSrc={uploadUrl ?? displaySrc}
            suggestion={suggestion}
            busy={suggesting}
            piercings={piercings}
            piercingKind={piercingKind}
            onPiercingKind={setPiercingKind}
            onAddPiercing={(file) => void addPiercing(file)}
            onPiercingPlacement={movePiercing}
            onScan={scanBestLook}
            onNext={nextSuggestion}
            onApply={applySuggestion}
            onUpload={() => photoInputRef.current?.click()}
          />
        ) : null}

        <section className={`mx-auto grid w-full max-w-4xl grid-cols-2 gap-4 ${studioMode === "outfit" ? "" : "hidden"}`}>
          <div className="col-span-2 -mx-4 flex items-center justify-end gap-2 overflow-x-auto px-4">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F43F5E] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.25)] hover:bg-[#FB7185]"
            >
              <Upload size={14} />
              Upload Your Photo
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FB7185] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.2)] hover:bg-[#F43F5E]">
              <Upload size={14} />
              Upload Garment
              <input
                ref={garmentInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void useGarment(file);
                }}
              />
            </label>
            <ConfirmButton
              haptic={false}
              onClick={shuffle}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F43F5E] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_20px_rgba(244,63,94,0.25)] hover:bg-[#FB7185]"
            >
              <Dice5 size={14} />
              <Sparkles size={14} />
              Dress Me Up
            </ConfirmButton>
            <label className="inline-flex items-center gap-2 rounded-full border border-white bg-white/80 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1F1A1D] shadow-sm">
              Category
              <select
                aria-label="Item category"
                value={categoryChoice}
                onChange={(event) => onCategoryChange(event.target.value as CategoryChoice)}
                className="bg-transparent text-[11px] font-semibold uppercase tracking-[0.08em] outline-none"
              >
                <option value="auto">Auto-detect</option>
                {LAYER_IDS.map((layer) => (
                  <option key={layer} value={layer}>
                    {LAYER_LABEL[layer]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <OutfitPieceCard
            layer={active}
            variantKey={activePiece?.key ?? active}
            garmentSrc={activePiece?.src ?? null}
            onNext={() => cycleLayer(active, 1)}
            onRemove={clearGarment}
            canRemove={activeIndex != null}
            onUpload={(file) => void useGarment(file, active)}
          />
          <div
            className={`min-w-0 rounded-[28px] ${dropOver ? "ring-2 ring-white" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDropOver(true);
            }}
            onDragLeave={() => setDropOver(false)}
            onDrop={onDrop}
          >
            <LookCard
              pieces={pieces}
              active={active}
              worn={worn}
              onPlacement={setPlacement}
              onCycle={cycleLayer}
              onShuffle={shuffle}
              onActivate={setActive}
              onNext={() => cycleLayer(active, 1)}
              onPrev={() => cycleLayer(active, -1)}
              base={yourBase}
              onRemovePhoto={clearPhoto}
              showRemovePhoto={Boolean(displaySrc)}
              onRequestPhoto={() => photoInputRef.current?.click()}
              faceEditing={facePending.length > 0}
              onHoldOriginal={setHoldOriginal}
              onReelStep={displaySrc ? stepReel : undefined}
              piercings={piercings}
              onPiercingPlacement={movePiercing}
              extra={
                preparing ? (
                  <div className="pointer-events-none absolute left-3 top-12 z-[60] inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1F1A1D] shadow-sm">
                    <SkeletonBars />
                    Removing background
                  </div>
                ) : null
              }
            />
          </div>
        </section>

        <section className={`mx-auto mt-2 w-full max-w-md ${studioMode === "face" ? "" : "hidden"}`}>
          <article className="relative mx-auto aspect-[3/4] w-full overflow-hidden rounded-2xl border border-white bg-white shadow-[0_18px_40px_rgba(244,63,94,0.14)]">
            {yourBase}
            <PiercingLayers items={piercings} onChange={movePiercing} />
            <span className="absolute left-3 top-3 z-[60] rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] shadow-sm">Portrait</span>
            {morphLabel ? (
              <div className="pointer-events-none absolute left-3 top-12 z-[60] inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] shadow-sm">
                <SkeletonBars />
                {morphLabel}
              </div>
            ) : null}
            {displaySrc ? null : (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-[#F43F5E] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white"
              >
                <Upload size={15} />
                Upload Your Photo
              </button>
            )}
          </article>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#F43F5E] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
              Upload your earrings / piercing
              <input
                ref={piercingInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void addPiercing(file);
                }}
              />
            </label>
            <select
              aria-label="Piercing category"
              value={piercingKind}
              onChange={(event) => setPiercingKind(event.target.value as PiercingKind)}
              className="rounded-full border border-white bg-white px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em]"
            >
              {PIERCING_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setStudioMode("suggest")} className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F43F5E]">
              Suggest best look
            </button>
          </div>
          <div className="mt-4 rounded-3xl border border-white bg-white/80 p-4 shadow-[0_12px_40px_rgba(244,63,94,0.08)]">
            <FaceStudio
              tab={faceTab}
              selection={faceSelection}
              pending={facePending.length > 0}
              canGenerate={Boolean(uploadUrl || studioUrl)}
              onTab={setFaceTab}
              onChoose={chooseFace}
              onGenerateReel={generateReel}
              reel={reelFrames}
              retouchOpacity={retouchOpacity}
              onRetouchOpacity={(value) => {
                setRetouchOpacity(value);
                if (value > 0 && selectionRef.current.retouch === "original") chooseFace("retouch", "smooth-wrinkles");
              }}
              hairColor={hairColor}
              sampledSwatch={sampledSwatch}
              onHairColor={chooseHairColor}
              onUploadPng={(file) => void addGroomingFile(file)}
              customActive={faceTab === "hair" ? customHair : customBeard}
              onClearCustom={clearCustomGrooming}
            />
          </div>
        </section>

        <section className={`mt-4 rounded-3xl border border-white bg-white/80 p-4 shadow-[0_12px_40px_rgba(244,63,94,0.08)] backdrop-blur-md sm:p-5 ${studioMode === "outfit" ? "" : "hidden"}`}>
          <div>
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">
                  Garment fit · {LAYER_LABEL[active]}
                </h2>
                <button
                  type="button"
                  onClick={() => setPlacement(active, { ...baseFit })}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F43F5E]"
                >
                  <RotateCcw size={12} />
                  Reset Fit
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Slider
                  label="Top %"
                  value={Math.round(placement.top)}
                  min={0}
                  max={90}
                  hint="Drag on the photo, or set it here"
                  onChange={(value) => setPlacement(active, { ...placement, top: value })}
                />
                <Slider
                  label="Left %"
                  value={Math.round(placement.left)}
                  min={0}
                  max={80}
                  hint="Horizontal"
                  onChange={(value) => setPlacement(active, { ...placement, left: value })}
                />
                <Slider
                  label="Width %"
                  value={widthPercent}
                  min={50}
                  max={180}
                  hint="Side handles stretch width from the center"
                  onChange={(value) => {
                    const width = baseFit.width * (value / 100);
                    const centerX = placement.left + placement.width / 2;
                    setPlacement(active, {
                      ...placement,
                      width,
                      left: clamp(centerX - width / 2, -30, 100),
                    });
                  }}
                />
                <Slider
                  label="Height %"
                  value={heightPercent}
                  min={50}
                  max={180}
                  hint="Height changes on its own"
                  onChange={(value) => {
                    const height = baseFit.height * (value / 100);
                    const centerY = placement.top + placement.height / 2;
                    setPlacement(active, {
                      ...placement,
                      height,
                      top: clamp(centerY - height / 2, -8, 92),
                    });
                  }}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <ConfirmButton
                  onClick={regenerate}
                  disabled={!uploadUrl || busy}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F43F5E] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#FB7185] disabled:opacity-40"
                >
                  {busy ? <SkeletonBars /> : null}
                  Regenerate studio base
                </ConfirmButton>
                <p className="text-[11px] leading-4 text-[#1F1A1D]/70">
                  {activePiece ? `${LAYER_LABEL[active]} · ${activePiece.label}` : LAYER_LABEL[active]}. Drag, resize, or zoom without moving the other layers.
                </p>
              </div>
              {error ? <p className="mt-3 text-sm text-[#9F1239]">{error}</p> : null}
              {prompt ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.14em]">Studio prompt</summary>
                  <p className="mt-2 text-xs leading-5 text-[#1F1A1D]/75">{prompt}</p>
                </details>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
