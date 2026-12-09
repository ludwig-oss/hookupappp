export type HairId = "original" | "buzz-cut" | "textured-fringe" | "slicked-back" | "curly-medium" | "long-layers" | "bob-cut" | "high-ponytail";
export type BeardId = "original" | "clean-shaven" | "heavy-stubble" | "full-beard" | "goatee" | "mustache" | "boxed-beard";
export type BrowId = "original" | "thick-straight" | "high-arched" | "thin-90s" | "soft-feathered" | "bleached";
export type NoseId = "original" | "slimmer-bridge" | "lifted-tip" | "softer-contour";
export type ChinId = "original" | "sharper-vline" | "stronger-jaw" | "softer-rounded";
export type NeckId = "original" | "elongated" | "slimmer";
export type FaceFeature = "hair" | "beard" | "eyebrows" | "nose" | "chin" | "neck";

export type FaceSelection = {
  hair: HairId;
  beard: BeardId;
  eyebrows: BrowId;
  nose: NoseId;
  chin: ChinId;
  neck: NeckId;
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
  nose: "original",
  chin: "original",
  neck: "original",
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
  { id: "heavy-stubble", label: "Heavy Stubble", change: "heavy stubble" },
  { id: "full-beard", label: "Full Groomed Beard", change: "a full groomed beard" },
  { id: "goatee", label: "Goatee", change: "a goatee" },
  { id: "mustache", label: "Mustache", change: "a mustache" },
  { id: "boxed-beard", label: "Sharp Boxed Beard", change: "a sharp boxed beard" },
];

export const BROW_STYLES: StyleOption<BrowId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "thick-straight", label: "Thick Straight", change: "thick straight eyebrows" },
  { id: "high-arched", label: "High Arched", change: "high arched eyebrows" },
  { id: "thin-90s", label: "Thin 90s", change: "thin 1990s eyebrows" },
  { id: "soft-feathered", label: "Soft Feathered", change: "soft feathered eyebrows" },
  { id: "bleached", label: "Bleached", change: "bleached eyebrows" },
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
  { id: "softer-rounded", label: "Softer Rounded", change: "a softer rounded chin and jaw" },
];

export const NECK_STYLES: StyleOption<NeckId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "elongated", label: "Elongated Posture", change: "an elongated neck posture" },
  { id: "slimmer", label: "Slimmer Neckline", change: "a slimmer neckline" },
];

export const FACE_TABS: { id: FaceFeature; label: string }[] = [
  { id: "hair", label: "Hairstyles" },
  { id: "beard", label: "Beard" },
  { id: "eyebrows", label: "Eyebrows" },
  { id: "nose", label: "Nose" },
  { id: "chin", label: "Chin" },
  { id: "neck", label: "Neck" },
];

const CATALOG: Record<FaceFeature, StyleOption[]> = {
  hair: HAIR_STYLES,
  beard: BEARD_STYLES,
  eyebrows: BROW_STYLES,
  nose: NOSE_STYLES,
  chin: CHIN_STYLES,
  neck: NECK_STYLES,
};

export function stylesFor(feature: FaceFeature) {
  return CATALOG[feature];
}

export function topReelStyles(feature: FaceFeature) {
  return stylesFor(feature).filter((style) => style.id !== "original").slice(0, 5);
}

export function faceKey(selection: FaceSelection) {
  return `${selection.hair}|${selection.beard}|${selection.eyebrows}|${selection.nose}|${selection.chin}|${selection.neck}`;
}

export function isOriginalFace(selection: FaceSelection) {
  return (
    selection.hair === "original" &&
    selection.beard === "original" &&
    selection.eyebrows === "original" &&
    selection.nose === "original" &&
    selection.chin === "original" &&
    selection.neck === "original"
  );
}

export function buildFacePrompt(selection: FaceSelection) {
  const parts = [
    phrase("hairstyle", HAIR_STYLES.find((style) => style.id === selection.hair)?.change),
    phrase("beard", BEARD_STYLES.find((style) => style.id === selection.beard)?.change),
    phrase("eyebrows", BROW_STYLES.find((style) => style.id === selection.eyebrows)?.change),
    phrase("nose", NOSE_STYLES.find((style) => style.id === selection.nose)?.change),
    phrase("chin and jaw", CHIN_STYLES.find((style) => style.id === selection.chin)?.change),
    phrase("neck", NECK_STYLES.find((style) => style.id === selection.neck)?.change),
  ].filter((part): part is string => Boolean(part));

  const only = parts.length === 0 ? "Do not change the hairstyle, beard, or any facial feature." : `Only change ${parts.join(" and ")}.`;

  return `Keep the exact same person, facial identity, eyes, skin texture, camera angle, lighting, pose, and background 100% identical. ${only} Leave clothing, accessories, body, and framing unchanged.`;
}

function phrase(feature: string, change: string | null | undefined) {
  if (!change) return null;
  return `the ${feature} to ${change}`;
}
