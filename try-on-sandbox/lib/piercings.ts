import type { Placement } from "@/lib/features";

export type PiercingKind = "earrings" | "nose-stud" | "septum" | "lip" | "brow";

export type PiercingItem = {
  id: string;
  kind: PiercingKind;
  src: string;
  placement: Placement;
};

export const PIERCING_OPTIONS: { id: PiercingKind; label: string }[] = [
  { id: "earrings", label: "Earrings" },
  { id: "nose-stud", label: "Nose Stud/Ring" },
  { id: "septum", label: "Septum" },
  { id: "lip", label: "Lip Piercing" },
  { id: "brow", label: "Eyebrow Piercing" },
];

const PLACEMENTS: Record<PiercingKind, Placement> = {
  earrings: { top: 18, left: 28, width: 44, height: 16 },
  "nose-stud": { top: 28, left: 46, width: 12, height: 10 },
  septum: { top: 32, left: 44, width: 12, height: 8 },
  lip: { top: 40, left: 40, width: 20, height: 10 },
  brow: { top: 16, left: 38, width: 22, height: 8 },
};

export function piercingPlacement(kind: PiercingKind) {
  return { ...PLACEMENTS[kind] };
}
