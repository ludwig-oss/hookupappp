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
  height: number;
};

export type OutfitId = "dress" | "jeans" | "top" | "shoes" | "glasses" | "bag";

export const ZERO_FEATURES: FaceFeatures = {
  eyebrows: 0,
  nose: 0,
  chin: 0,
  neck: 0,
};

export const DEFAULT_FIT: Record<OutfitId, Placement> = {
  dress: { top: 26, left: 18, width: 64, height: 62 },
  jeans: { top: 46, left: 24, width: 52, height: 42 },
  top: { top: 22, left: 16, width: 68, height: 30 },
  shoes: { top: 78, left: 28, width: 44, height: 16 },
  glasses: { top: 8, left: 28, width: 44, height: 12 },
  bag: { top: 40, left: 62, width: 28, height: 30 },
};

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
