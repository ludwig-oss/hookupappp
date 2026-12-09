import type { Placement } from "@/lib/features";

export type LayerId =
  | "hat"
  | "glasses"
  | "earrings"
  | "jacket"
  | "top"
  | "bottoms"
  | "dress"
  | "gloves"
  | "bag"
  | "shoes";

export type BagMode = "hand" | "crossbody";

export type CatalogPiece = {
  key: string;
  label: string;
  src: string | null;
  mode?: BagMode;
};

export type UploadItem = {
  id: string;
  url: string;
  label: string;
  mode?: BagMode;
};

type Zone = { z: number; placement: Placement };

export const LAYER_IDS: LayerId[] = [
  "hat",
  "glasses",
  "earrings",
  "jacket",
  "top",
  "bottoms",
  "dress",
  "gloves",
  "bag",
  "shoes",
];

export const SEPARATE_LAYERS: LayerId[] = ["jacket", "top", "bottoms"];

export const LAYER_LABEL: Record<LayerId, string> = {
  hat: "Hat",
  glasses: "Glasses",
  earrings: "Earrings",
  jacket: "Jacket",
  top: "Shirt",
  bottoms: "Trousers",
  dress: "Dress",
  gloves: "Gloves",
  bag: "Handbag",
  shoes: "Shoes",
};

const CATALOG: Record<LayerId, CatalogPiece[]> = {
  hat: [
    { key: "cap", label: "Cap", src: null },
    { key: "brim", label: "Brim", src: null },
    { key: "beanie", label: "Beanie", src: null },
  ],
  glasses: [
    { key: "round", label: "Round", src: null },
    { key: "square", label: "Square", src: null },
    { key: "sun", label: "Sun", src: null },
  ],
  earrings: [
    { key: "studs", label: "Studs", src: null },
    { key: "hoops", label: "Hoops", src: null },
    { key: "drops", label: "Drops", src: null },
  ],
  jacket: [
    { key: "zip", label: "Zip-up", src: null },
    { key: "puffer", label: "Puffer", src: null },
    { key: "coat", label: "Coat", src: null },
  ],
  top: [
    { key: "tee", label: "Tee", src: null },
    { key: "shirt", label: "Shirt", src: null },
    { key: "sweater", label: "Sweater", src: null },
  ],
  bottoms: [
    { key: "trousers", label: "Trousers", src: null },
    { key: "jeans", label: "Jeans", src: null },
    { key: "shorts", label: "Shorts", src: null },
  ],
  dress: [
    { key: "slip", label: "Dress", src: null },
    { key: "midi", label: "Midi", src: null },
    { key: "overall", label: "Overall", src: null },
  ],
  gloves: [
    { key: "short", label: "Short", src: null },
    { key: "opera", label: "Opera", src: null },
    { key: "knit", label: "Knit", src: null },
  ],
  bag: [
    { key: "hand", label: "Hand-held", src: null, mode: "hand" },
    { key: "crossbody", label: "Crossbody", src: null, mode: "crossbody" },
    { key: "tote", label: "Tote", src: null, mode: "hand" },
  ],
  shoes: [
    { key: "sneakers", label: "Sneakers", src: null },
    { key: "heels", label: "Heels", src: null },
    { key: "boots", label: "Boots", src: null },
  ],
};

const ZONES: Record<Exclude<LayerId, "bag">, Zone> = {
  hat: { z: 55, placement: { top: 2, left: 36, width: 28, height: 10 } },
  glasses: { z: 50, placement: { top: 13, left: 38, width: 24, height: 8 } },
  earrings: { z: 50, placement: { top: 15, left: 34, width: 32, height: 10 } },
  jacket: { z: 38, placement: { top: 21, left: 23, width: 54, height: 38 } },
  top: { z: 30, placement: { top: 22, left: 26, width: 48, height: 26 } },
  bottoms: { z: 25, placement: { top: 45, left: 28, width: 44, height: 40 } },
  dress: { z: 35, placement: { top: 22, left: 24, width: 52, height: 62 } },
  gloves: { z: 40, placement: { top: 46, left: 20, width: 60, height: 16 } },
  shoes: { z: 20, placement: { top: 86, left: 31, width: 38, height: 12 } },
};

const BAG_HAND: Zone = { z: 45, placement: { top: 50, left: 63, width: 22, height: 26 } };
const BAG_CROSS: Zone = { z: 48, placement: { top: 24, left: 30, width: 40, height: 42 } };

const SHUFFLE_ORDER: LayerId[] = ["hat", "glasses", "earrings", "jacket", "top", "dress", "bottoms", "gloves", "bag", "shoes"];

export function optionsFor(layer: LayerId, uploads: UploadItem[]) {
  return [
    ...CATALOG[layer],
    ...uploads.map((item) => ({
      key: item.id,
      label: item.label,
      src: item.url,
      mode: item.mode,
    })),
  ];
}

export function zoneFor(layer: LayerId, piece: CatalogPiece): Zone {
  if (layer === "bag") return piece.mode === "crossbody" || piece.key === "crossbody" ? BAG_CROSS : BAG_HAND;
  return ZONES[layer];
}

export function initialFits() {
  const fits = {} as Record<LayerId, Placement>;
  for (const layer of LAYER_IDS) fits[layer] = zoneFor(layer, CATALOG[layer][0]).placement;
  return fits;
}

export function applyWear(worn: Partial<Record<LayerId, number>>, layer: LayerId, index: number) {
  const next = { ...worn, [layer]: index };
  if (layer === "dress") {
    delete next.jacket;
    delete next.top;
    delete next.bottoms;
  }
  if (layer === "jacket" || layer === "top" || layer === "bottoms") delete next.dress;
  return next;
}

export function shuffleLook(uploads: Partial<Record<LayerId, UploadItem[]>>) {
  const dressLook = Math.random() < 0.5;
  const chosen: LayerId[] = dressLook
    ? ["hat", "glasses", "earrings", "dress", "gloves", "bag", "shoes"]
    : ["hat", "glasses", "earrings", "jacket", "top", "bottoms", "gloves", "bag", "shoes"];
  const worn: Partial<Record<LayerId, number>> = {};
  const placements: Partial<Record<LayerId, Placement>> = {};
  const delay: Partial<Record<LayerId, number>> = {};
  for (const layer of chosen) {
    const options = optionsFor(layer, uploads[layer] ?? []);
    const index = Math.floor(Math.random() * options.length);
    worn[layer] = index;
    placements[layer] = zoneFor(layer, options[index]).placement;
    delay[layer] = SHUFFLE_ORDER.indexOf(layer) * 0.09;
  }
  return {
    worn,
    placements,
    delay,
    label: dressLook ? "A dress look is sliding on, piece by piece." : "Separates are sliding on, piece by piece.",
    focus: (dressLook ? "dress" : "top") as LayerId,
  };
}

const EXACT = new Set(["top", "tee", "cap", "hat", "bag"]);

function hasToken(tokens: string[], word: string) {
  return tokens.some((token) => token === word || (!EXACT.has(word) && (token.startsWith(word) || token.endsWith(word))));
}

export function detectLayer(filename: string, width: number, height: number): { layer: LayerId; mode?: BagMode } {
  const tokens = filename.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const rules: { words: string[]; layer: LayerId; mode?: BagMode }[] = [
    { words: ["crossbody"], layer: "bag", mode: "crossbody" },
    { words: ["earring", "earrings"], layer: "earrings" },
    { words: ["glass", "glasses", "sunglass", "sunglasses"], layer: "glasses" },
    { words: ["glove", "gloves"], layer: "gloves" },
    { words: ["sneaker", "sneakers", "heel", "heels", "shoe", "shoes", "boot", "boots"], layer: "shoes" },
    { words: ["beanie", "hat", "cap"], layer: "hat" },
    { words: ["overall", "overalls", "jumpsuit", "dungaree"], layer: "dress" },
    { words: ["dress", "gown"], layer: "dress" },
    { words: ["jacket", "coat", "blazer", "puffer"], layer: "jacket" },
    { words: ["short", "shorts", "pant", "pants", "jean", "jeans", "trouser", "trousers"], layer: "bottoms" },
    { words: ["sweater", "hoodie", "shirt", "tee", "blouse", "top"], layer: "top" },
    { words: ["bag", "purse", "tote", "handbag"], layer: "bag", mode: "hand" },
  ];
  for (const rule of rules) {
    if (rule.words.some((word) => hasToken(tokens, word))) return { layer: rule.layer, mode: rule.mode };
  }

  const ratio = width / Math.max(1, height);
  if (ratio >= 1.65) return { layer: ratio >= 2.4 ? "glasses" : "shoes" };
  if (ratio <= 0.58) return { layer: ratio <= 0.4 ? "dress" : "bottoms" };
  return { layer: "top" };
}
