export type HairId = "original" | "buzz-cut" | "textured-fringe" | "slicked-back" | "curly-medium" | "long-layers" | "bob-cut" | "high-ponytail";
export type BeardId = "original" | "clean-shaven" | "light-stubble" | "heavy-stubble" | "goatee" | "mustache" | "full-beard" | "boxed-beard";
export type HairColorId = "auto" | "black" | "dark-brown" | "auburn" | "blonde" | "salt-pepper";
export type BrowId = "original" | "thick-straight" | "high-arched" | "thin-90s" | "soft-feathered" | "bleached";
export type EyeId = "original" | "almond-lift" | "brighter" | "softer-hooded";
export type NoseId = "original" | "slimmer-bridge" | "lifted-tip" | "softer-contour";
export type ChinId = "original" | "sharper-vline" | "stronger-jaw" | "lifted-chin";
export type RetouchId = "original" | "smooth-wrinkles" | "clear-blemishes" | "studio-glow";
export type FaceFeature = "hair" | "beard" | "eyebrows" | "eyes" | "nose" | "chin" | "retouch";

export type FaceSelection = {
  hair: HairId;
  beard: BeardId;
  eyebrows: BrowId;
  eyes: EyeId;
  nose: NoseId;
  chin: ChinId;
  retouch: RetouchId;
};

export type StyleOption<T extends string = string> = {
  id: T;
  label: string;
  change: string | null;
};

export const ORIGINAL_FACE: FaceSelection = {
  hair: "original",
  beard: "original",
  eyebrows: "original",
  eyes: "original",
  nose: "original",
  chin: "original",
  retouch: "original",
};

export const HAIR_STYLES: StyleOption<HairId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "buzz-cut", label: "Buzz Cut", change: "a buzz cut" },
  { id: "textured-fringe", label: "Textured Fringe", change: "a textured fringe" },
  { id: "slicked-back", label: "Slicked Back", change: "slicked back hair" },
  { id: "curly-medium", label: "Curly Medium", change: "medium curly hair" },
  { id: "long-layers", label: "Long Layers", change: "long layers" },
  { id: "bob-cut", label: "Bob Cut", change: "a bob cut" },
  { id: "high-ponytail", label: "High Ponytail", change: "a high ponytail" },
];

export const BEARD_STYLES: StyleOption<BeardId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "clean-shaven", label: "Clean Shaven", change: "clean shaven" },
  { id: "light-stubble", label: "Light Stubble", change: "light stubble" },
  { id: "heavy-stubble", label: "Heavy Stubble", change: "heavy stubble" },
  { id: "goatee", label: "Goatee", change: "a goatee" },
  { id: "mustache", label: "Mustache", change: "a mustache" },
  { id: "full-beard", label: "Full Groomed Beard", change: "a full groomed beard" },
  { id: "boxed-beard", label: "Sharp Boxed Beard", change: "a sharp boxed beard" },
];

export const HAIR_COLORS: { id: HairColorId; label: string; swatch: string }[] = [
  { id: "auto", label: "Match photo", swatch: "" },
  { id: "black", label: "Black", swatch: "#161210" },
  { id: "dark-brown", label: "Dark Brown", swatch: "#48281C" },
  { id: "auburn", label: "Auburn", swatch: "#8A3A20" },
  { id: "blonde", label: "Blonde", swatch: "#D6B068" },
  { id: "salt-pepper", label: "Salt & Pepper", swatch: "#6E6B66" },
];

export const BROW_STYLES: StyleOption<BrowId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "thick-straight", label: "Thick Straight", change: "thick straight eyebrows" },
  { id: "high-arched", label: "High Arched", change: "high arched eyebrows" },
  { id: "thin-90s", label: "Thin 90s", change: "thin 1990s eyebrows" },
  { id: "soft-feathered", label: "Soft Feathered", change: "soft feathered eyebrows" },
  { id: "bleached", label: "Bleached", change: "bleached eyebrows" },
];

export const EYE_STYLES: StyleOption<EyeId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "almond-lift", label: "Almond Lift", change: "almond-shaped eyes with a subtle lift" },
  { id: "brighter", label: "Larger Brighter Eyes", change: "slightly larger, brighter eyes" },
  { id: "softer-hooded", label: "Softer Hooded", change: "softer hooded eyes" },
];

export const NOSE_STYLES: StyleOption<NoseId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "slimmer-bridge", label: "Slimmer Bridge", change: "a slimmer nose bridge" },
  { id: "lifted-tip", label: "Lifted Tip", change: "a slightly lifted nose tip" },
  { id: "softer-contour", label: "Softer Contour", change: "a softer nose contour" },
];

export const CHIN_STYLES: StyleOption<ChinId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "sharper-vline", label: "Sharper V-Line", change: "a sharper V-line chin and jaw" },
  { id: "stronger-jaw", label: "Stronger Jawline", change: "a stronger jawline" },
  { id: "lifted-chin", label: "Lifted Double-Chin", change: "a lifted chin with the double chin reduced" },
];

export const RETOUCH_STYLES: StyleOption<RetouchId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "smooth-wrinkles", label: "Smooth Wrinkles & Fine Lines", change: "smoother skin with wrinkles and fine lines softened while pores stay natural" },
  { id: "clear-blemishes", label: "Clear Blemishes & Even Tone", change: "clearer skin with blemishes reduced and tone evened while texture stays real" },
  { id: "studio-glow", label: "Natural Studio Glow", change: "a natural studio glow with healthy skin, not plastic or airbrushed" },
];

export const FACE_TABS: { id: FaceFeature; label: string }[] = [
  { id: "hair", label: "Hairstyles" },
  { id: "beard", label: "Beard" },
  { id: "eyebrows", label: "Eyebrows" },
  { id: "eyes", label: "Eyes" },
  { id: "nose", label: "Nose" },
  { id: "chin", label: "Chin & Jaw" },
  { id: "retouch", label: "Retouch" },
];

const CATALOG: Record<FaceFeature, StyleOption[]> = {
  hair: HAIR_STYLES,
  beard: BEARD_STYLES,
  eyebrows: BROW_STYLES,
  eyes: EYE_STYLES,
  nose: NOSE_STYLES,
  chin: CHIN_STYLES,
  retouch: RETOUCH_STYLES,
};

const CATEGORY_NAME: Record<FaceFeature, string> = {
  hair: "hairstyle",
  beard: "beard",
  eyebrows: "eyebrows",
  eyes: "eyes",
  nose: "nose",
  chin: "chin and jaw",
  retouch: "skin",
};

export function stylesFor(feature: FaceFeature) {
  return CATALOG[feature];
}

export function variantKey(feature: FaceFeature, style: string) {
  return `${feature}|${style}`;
}

export function topReelStyles(feature: FaceFeature) {
  return stylesFor(feature).filter((style) => style.id !== "original").slice(0, 5);
}

export function faceKey(selection: FaceSelection) {
  return `${selection.hair}|${selection.beard}|${selection.eyebrows}|${selection.eyes}|${selection.nose}|${selection.chin}|${selection.retouch}`;
}

export function isOriginalFace(selection: FaceSelection) {
  return FACE_TABS.every((tab) => selection[tab.id] === "original");
}

export function buildCategoryPrompt(category: FaceFeature, style: string) {
  const option = stylesFor(category).find((item) => item.id === style);
  if (!option) return null;
  if (!option.change) return null;
  return `Keep the exact same person, facial identity, camera angle, lighting, pose, and background 100% identical. Only change the ${CATEGORY_NAME[category]} to ${option.change}. Do not change clothing, body, or framing.`;
}

export function buildFacePrompt(selection: FaceSelection) {
  const parts = FACE_TABS.map((tab) => phrase(CATEGORY_NAME[tab.id], stylesFor(tab.id).find((style) => style.id === selection[tab.id])?.change)).filter(
    (part): part is string => Boolean(part),
  );
  const only = parts.length === 0 ? "Do not change the hairstyle, beard, eyes, or skin." : `Only change ${parts.join(" and ")}.`;
  return `Keep the exact same person, facial identity, camera angle, lighting, pose, and background 100% identical. ${only} Leave clothing, accessories, body, and framing unchanged.`;
}

function phrase(feature: string, change: string | null | undefined) {
  if (!change) return null;
  return `the ${feature} to ${change}`;
}
