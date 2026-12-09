export type BrowId = "original" | "thick-straight" | "high-arched" | "thin-90s" | "soft-feathered" | "bleached" | "no-brows";
export type NoseId = "original" | "slimmer-bridge" | "lifted-tip" | "softer-contour";
export type ChinId = "original" | "sharper-vline" | "stronger-jaw" | "softer-rounded";
export type NeckId = "original" | "elongated" | "slimmer";
export type FaceFeature = "eyebrows" | "nose" | "chin" | "neck";

export type FaceSelection = {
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
  eyebrows: "original",
  nose: "original",
  chin: "original",
  neck: "original",
};

export const BROW_STYLES: StyleOption<BrowId>[] = [
  { id: "original", label: "Original", change: null },
  { id: "thick-straight", label: "Thick Straight", change: "thick straight eyebrows" },
  { id: "high-arched", label: "High Arched", change: "high arched eyebrows" },
  { id: "thin-90s", label: "Thin 90s", change: "thin 1990s eyebrows" },
  { id: "soft-feathered", label: "Soft Feathered", change: "soft feathered eyebrows" },
  { id: "bleached", label: "Bleached", change: "bleached eyebrows" },
  { id: "no-brows", label: "No Brows", change: "no eyebrows, with smooth natural skin where the brows were" },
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
  { id: "eyebrows", label: "Eyebrows" },
  { id: "nose", label: "Nose" },
  { id: "chin", label: "Chin" },
  { id: "neck", label: "Neck" },
];

export function faceKey(selection: FaceSelection) {
  return `${selection.eyebrows}|${selection.nose}|${selection.chin}|${selection.neck}`;
}

export function isOriginalFace(selection: FaceSelection) {
  return selection.eyebrows === "original" && selection.nose === "original" && selection.chin === "original" && selection.neck === "original";
}

export function buildFacePrompt(selection: FaceSelection) {
  const parts = [
    phrase("eyebrows", BROW_STYLES.find((style) => style.id === selection.eyebrows)?.change),
    phrase("nose", NOSE_STYLES.find((style) => style.id === selection.nose)?.change),
    phrase("chin and jaw", CHIN_STYLES.find((style) => style.id === selection.chin)?.change),
    phrase("neck", NECK_STYLES.find((style) => style.id === selection.neck)?.change),
  ].filter((part): part is string => Boolean(part));

  const only = parts.length === 0 ? "Do not change any facial feature." : `Only change ${parts.join(" and ")}.`;

  return [
    "Keep the exact same person, lighting, skin texture, hair, expression, pose, and background 100% identical.",
    only,
    "Do not change the body, clothing, framing, or identity. No text, no watermark, no extra people.",
  ].join(" ");
}

function phrase(feature: string, change: string | null | undefined) {
  if (!change) return null;
  return `the ${feature} to ${change}`;
}
