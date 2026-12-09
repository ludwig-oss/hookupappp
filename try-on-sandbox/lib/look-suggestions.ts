import {
  BEARD_STYLES,
  BROW_STYLES,
  HAIR_STYLES,
  ORIGINAL_FACE,
  type BeardId,
  type BrowId,
  type ChinId,
  type FaceSelection,
  type HairId,
  type NeckId,
  type NoseId,
} from "@/lib/face-styles";

export type Presentation = "masculine" | "feminine" | "androgynous";
export type LookVariant = "best" | "casual-dating" | "sharp-evening" | "natural-everyday";

export type LookAnalysis = {
  presentation: Presentation;
  hair: HairId;
  beard: BeardId;
  eyebrows: BrowId;
  nose: NoseId;
  chin: ChinId;
  neck: NeckId;
  reasons: string[];
};

export const LOOK_VARIANTS: LookVariant[] = ["best", "casual-dating", "sharp-evening", "natural-everyday"];

export const LOOK_TITLES: Record<LookVariant, string> = {
  best: "Best match",
  "casual-dating": "Casual Dating Look",
  "sharp-evening": "Sharp Evening Look",
  "natural-everyday": "Natural Everyday Look",
};

const HAIR = new Set<string>(HAIR_STYLES.map((style) => style.id));
const BEARDS = new Set<string>(BEARD_STYLES.map((style) => style.id));
const BROWS = new Set<string>(BROW_STYLES.map((style) => style.id));
const NOSES = new Set<string>(["original", "slimmer-bridge", "lifted-tip", "softer-contour"]);
const CHINS = new Set<string>(["original", "sharper-vline", "stronger-jaw", "softer-rounded"]);
const NECKS = new Set<string>(["original", "elongated", "slimmer"]);

const HAIR_TAG: Record<HairId, string | null> = {
  original: null,
  "buzz-cut": "Buzz Cut",
  "textured-fringe": "Textured Fringe",
  "slicked-back": "Slicked Back",
  "curly-medium": "Textured Medium Layers",
  "long-layers": "Long Layers",
  "bob-cut": "Bob Cut",
  "high-ponytail": "High Ponytail",
};

const BEARD_TAG: Record<BeardId, string | null> = {
  original: null,
  "clean-shaven": "Clean Shaven",
  "heavy-stubble": "Groomed Stubble",
  "full-beard": "Full Groomed Beard",
  goatee: "Goatee",
  mustache: "Mustache",
  "boxed-beard": "Sharp Boxed Beard",
};

const BROW_TAG: Record<BrowId, string | null> = {
  original: null,
  "thick-straight": "Balanced Brows",
  "high-arched": "High Arched Brows",
  "thin-90s": "Thin 90s Brows",
  "soft-feathered": "Soft Feathered Brows",
  bleached: "Bleached Brows",
};

export function fallbackAnalysis(): LookAnalysis {
  return {
    presentation: "androgynous",
    hair: "curly-medium",
    beard: "heavy-stubble",
    eyebrows: "thick-straight",
    nose: "original",
    chin: "original",
    neck: "original",
    reasons: [
      "Medium layers soften the forehead without covering the eyes.",
      "Groomed stubble marks the jaw and stays light.",
      "Balanced brows keep the eyes the focus.",
    ],
  };
}

export function normalizeAnalysis(value: unknown): LookAnalysis {
  const fallback = fallbackAnalysis();
  if (!value || typeof value !== "object") return fallback;
  const raw = value as Record<string, unknown>;
  const presentation = raw.presentation === "masculine" || raw.presentation === "feminine" || raw.presentation === "androgynous" ? raw.presentation : fallback.presentation;
  const reasons = Array.isArray(raw.reasons) ? raw.reasons.map((item) => String(item).trim()).filter(Boolean).slice(0, 3) : fallback.reasons;
  return {
    presentation,
    hair: pick(raw.hair, HAIR, fallback.hair) as HairId,
    beard: beardFor(presentation, pick(raw.beard, BEARDS, fallback.beard) as BeardId),
    eyebrows: pick(raw.eyebrows, BROWS, fallback.eyebrows) as BrowId,
    nose: pick(raw.nose, NOSES, "original") as NoseId,
    chin: pick(raw.chin, CHINS, "original") as ChinId,
    neck: pick(raw.neck, NECKS, "original") as NeckId,
    reasons: reasons.length ? reasons : fallback.reasons,
  };
}

export function selectionFor(variant: LookVariant, analysis: LookAnalysis): FaceSelection {
  const feminine = analysis.presentation === "feminine";
  const masculine = analysis.presentation === "masculine";
  if (variant === "best") {
    return {
      hair: analysis.hair,
      beard: beardFor(analysis.presentation, analysis.beard),
      eyebrows: analysis.eyebrows,
      nose: analysis.nose,
      chin: analysis.chin,
      neck: analysis.neck,
    };
  }
  if (variant === "casual-dating") {
    return {
      ...ORIGINAL_FACE,
      hair: feminine ? "long-layers" : "textured-fringe",
      beard: masculine ? "heavy-stubble" : "clean-shaven",
      eyebrows: "soft-feathered",
    };
  }
  if (variant === "sharp-evening") {
    return {
      ...ORIGINAL_FACE,
      hair: feminine ? "high-ponytail" : "slicked-back",
      beard: masculine ? "boxed-beard" : "clean-shaven",
      eyebrows: feminine ? "high-arched" : "thick-straight",
      chin: masculine ? "stronger-jaw" : "original",
    };
  }
  return {
    ...ORIGINAL_FACE,
    hair: feminine ? "bob-cut" : "curly-medium",
    beard: masculine ? "clean-shaven" : "original",
    eyebrows: "soft-feathered",
  };
}

export function lookTag(selection: FaceSelection) {
  return [HAIR_TAG[selection.hair], BEARD_TAG[selection.beard], BROW_TAG[selection.eyebrows]].filter((part): part is string => Boolean(part)).join(" • ");
}

export function reasonsFor(variant: LookVariant, selection: FaceSelection, analysis: LookAnalysis) {
  if (variant === "best") return analysis.reasons.slice(0, 3);
  const tag = lookTag(selection);
  if (variant === "casual-dating") {
    return [`${tag} keeps the look easy to wear up close.`, "The shape stays close to the face you already have.", "Clothes and pose are left alone."];
  }
  if (variant === "sharp-evening") {
    return [`${tag} reads cleaner in evening light.`, "The lines follow the jaw and brows that are already there.", "Nothing about the body or outfit is redrawn."];
  }
  return [`${tag} is a lighter everyday version of the same face.`, "Hair and brows shift just enough to feel finished.", "The photo, pose, and clothes stay yours."];
}

export function buildSuggestPrompt(selection: FaceSelection) {
  const hair = HAIR_STYLES.find((style) => style.id === selection.hair)?.change;
  const beard = BEARD_STYLES.find((style) => style.id === selection.beard)?.change;
  const brows = BROW_STYLES.find((style) => style.id === selection.eyebrows)?.change;
  const changes = [hair, beard, brows].filter((part): part is string => Boolean(part));
  const apply = changes.length ? `Apply ${changes.join(", ")} naturally.` : "Do not change the hair, facial hair, or eyebrows.";
  return `Keep the exact same person, eyes, skin texture, expression, and lighting 100% identical. ${apply} Do not change clothing, body, pose, camera angle, or background.`;
}

export const VISION_PROMPT = [
  "You analyze one portrait for a flattering hair, beard, and brow update.",
  "Study face shape, forehead-to-chin ratio, current hair volume, jawline definition, eyebrow thickness, and gender presentation.",
  "Reply with JSON only. Use these exact ids.",
  "hair: buzz-cut | textured-fringe | slicked-back | curly-medium | long-layers | bob-cut | high-ponytail",
  "beard: original | clean-shaven | heavy-stubble | full-beard | goatee | mustache | boxed-beard",
  "eyebrows: original | thick-straight | high-arched | thin-90s | soft-feathered | bleached",
  "nose: original | slimmer-bridge | lifted-tip | softer-contour",
  "chin: original | sharper-vline | stronger-jaw | softer-rounded",
  "neck: original | elongated | slimmer",
  "presentation: masculine | feminine | androgynous",
  "Prefer original for nose, chin, and neck. If presentation is feminine, beard must be original or clean-shaven.",
  '{"presentation":"androgynous","hair":"curly-medium","beard":"heavy-stubble","eyebrows":"thick-straight","nose":"original","chin":"original","neck":"original","reasons":["reason one","reason two","reason three"]}',
].join(" ");

function beardFor(presentation: Presentation, beard: BeardId): BeardId {
  if (presentation === "feminine") return beard === "original" ? "original" : "clean-shaven";
  if (presentation === "androgynous" && (beard === "full-beard" || beard === "boxed-beard")) return "heavy-stubble";
  return beard;
}

function pick(value: unknown, allowed: Set<string>, fallback: string) {
  return typeof value === "string" && allowed.has(value) ? value : fallback;
}
