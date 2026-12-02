import type { Garment, StylistResult } from "@/lib/types";

const LINES: Record<string, string> = {
  "plaid-blazer:plaid-skirt":
    "The yellow tartan is the signature. Blazer and pleated mini, worn as one set, with nothing else competing.",
  "moto-jacket:denim-skirt":
    "Black leather over a denim mini. One hard jacket, one easy skirt, the proportion a stylist would actually send out.",
  "moto-jacket:tailored-trousers":
    "The moto jacket is the attitude and the trouser is the discipline. Stop at those two.",
  "moto-jacket:plaid-skirt":
    "Leather on tartan is loud enough. Keep the hem short and do not add another print.",
  "cropped-cardigan:mint-skirt":
    "Ivory knit over mint texture. Soft on soft, cut short so the color stays the point.",
  "cropped-cardigan:denim-skirt":
    "A white cardigan takes the edge off the denim mini. Daylight, not costume.",
  "cropped-cardigan:tailored-trousers":
    "Cropped ivory above a long charcoal line. The gap at the waist is the styling.",
  "satin-slip:tailored-trousers":
    "Satin stays above the waist and the trouser does the structure. Leave the jewelry off.",
  "satin-slip:mint-skirt":
    "Champagne against mint is the soft editorial. One sheen, one texture, both short.",
  "satin-slip:denim-skirt":
    "A slip over denim is the after-hours version of daytime. Keep the shoes quiet.",
  "satin-slip:plaid-skirt":
    "The tartan skirt is the print. The satin top only has to catch the light.",
  "plaid-blazer:tailored-trousers":
    "The tartan blazer is the only pattern. Charcoal trousers let it read as tailoring, not a costume.",
  "plaid-blazer:denim-skirt":
    "Tartan on top, denim below. The blazer is the event and the skirt keeps it young.",
  "plaid-blazer:mint-skirt":
    "Yellow tartan needs a cool bottom. Mint does that without starting a second print.",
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
