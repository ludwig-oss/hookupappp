import type { Garment, LookScore, StylistResult } from "@/lib/types";

const LINES: Record<string, string> = {
  "mm-gingham-shirt:mm-vichy-skirt":
    "The gingham is the signature. Shirt and checked mini, worn as one Miu Miu set, with nothing else competing.",
  "mm-blouson:mm-suede-pants":
    "White volume over cinnamon suede. The jacket leads and the trouser keeps the line.",
  "mm-poplin-shirt:mm-denim-jeans":
    "A white shirt and navy denim is the clean daytime uniform. Stop there.",
  "mm-blouson:mm-pleated-flannel":
    "The blouson carries the volume, so the pleated skirt stays narrow and lets that one piece speak.",
};

function pairScore(top: Garment, bottom: Garment): number {
  let score = 0;
  if (top.setId && top.setId === bottom.setId) score += 48;
  const shared = top.colors.filter((color) => bottom.colors.includes(color));
  score += shared.length * 10;
  if (top.colors.includes("black") || bottom.colors.includes("black")) score += 8;
  if (top.volume === "volume" && bottom.volume === "slim") score += 16;
  if (top.volume === "slim" && bottom.volume === "balanced") score += 10;
  if (top.volume === "balanced" && bottom.volume === "slim") score += 9;
  if (top.volume === "volume" && bottom.volume === "volume") score -= 12;
  if (top.colors.includes("ivory") && bottom.colors.includes("charcoal")) score += 14;
  if (top.colors.includes("black") && bottom.colors.includes("denim")) score += 12;
  if (top.colors.includes("ivory") && bottom.colors.includes("mint")) score += 12;
  if (top.colors.includes("champagne") && bottom.colors.includes("charcoal")) score += 12;
  return score;
}

function sentence(top: Garment, bottom: Garment): string {
  const keyed = LINES[`${top.id}:${bottom.id}`];
  if (keyed) return keyed;
  if (top.setId && top.setId === bottom.setId) {
    return `${top.name} and ${bottom.name} belong together. Wear them as the set and let everything else recede.`;
  }
  if (top.volume === "volume" && bottom.volume === "slim") {
    return `${top.name} carries the volume, so the ${bottom.name.toLowerCase()} stays narrow and lets that one piece speak.`;
  }
  return `${top.name} with the ${bottom.name.toLowerCase()}. One piece leads, the other keeps the line clean.`;
}

function clamp(value: number): number {
  return Math.max(12, Math.min(96, Math.round(value)));
}

export function scoreLook(top?: Garment, bottom?: Garment, shoe?: Garment): LookScore {
  if (!top || !bottom) {
    return { outfit: 0, shoes: 0, note: "Choose a top and a bottom before the look can be scored." };
  }
  const outfit = clamp(36 + pairScore(top, bottom) * 0.64);
  let shoes = 36;
  if (shoe) {
    shoes = 58;
    const shared = shoe.colors.filter((color) => top.colors.includes(color) || bottom.colors.includes(color));
    shoes += shared.length * 8;
    if (shoe.designer === top.designer || shoe.designer === bottom.designer) shoes += 8;
    if (/pump|heel|sling/i.test(shoe.name) && bottom.volume === "slim") shoes += 10;
    if (/boot/i.test(shoe.name) && top.volume === "volume") shoes += 8;
    if (shoe.colors.includes("black") || shoe.colors.includes("white")) shoes += 4;
  }
  return { outfit, shoes: clamp(shoes), note: sentence(top, bottom) };
}

export function styleOutfit(items: Garment[], salt = 0): StylistResult {
  const tops = items.filter((item) => item.category === "top");
  const bottoms = items.filter((item) => item.category === "bottom");

  if (!tops.length || !bottoms.length) {
    return {
      topId: tops[0]?.id ?? "",
      bottomId: bottoms[0]?.id ?? "",
      note: "The closet needs a top and a bottom before a look can be sent out.",
      source: "fallback",
    };
  }

  const ranked = tops
    .flatMap((top) => bottoms.map((bottom) => ({ top, bottom, score: pairScore(top, bottom) })))
    .sort((a, b) => b.score - a.score);

  const pool = ranked.slice(0, 4);
  const pick = pool[Math.abs(salt) % pool.length] ?? ranked[0];

  return {
    topId: pick.top.id,
    bottomId: pick.bottom.id,
    note: sentence(pick.top, pick.bottom),
    source: "fallback",
  };
}
