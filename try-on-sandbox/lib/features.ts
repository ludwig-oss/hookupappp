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

export const ZERO_FEATURES: FaceFeatures = {
  eyebrows: 0,
  nose: 0,
  chin: 0,
  neck: 0,
};

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
