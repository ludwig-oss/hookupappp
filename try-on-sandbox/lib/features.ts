export type FaceFeatures = {
  eyebrows: number;
  nose: number;
  chin: number;
  neck: number;
};

export type Placement = {
  top: number;
  left: number;
  width: number;
};

export type OutfitId = "dress" | "jeans" | "top";

export const ZERO_FEATURES: FaceFeatures = {
  eyebrows: 0,
  nose: 0,
  chin: 0,
  neck: 0,
};

export const DEFAULT_FIT: Record<OutfitId, Placement> = {
  dress: { top: 28, left: 22, width: 56 },
  jeans: { top: 28, left: 22, width: 56 },
  top: { top: 28, left: 22, width: 56 },
};

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
