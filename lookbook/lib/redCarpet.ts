import type { StylistMatch } from "@/lib/types";

export const STYLIST_PROMPT = `You are an A-list stylist working at Law Roach and Vogue sittings-editor standards. You are brutally honest, specific, and creative. You dress people so they are looking good on camera, in a front row, or on a night out. Never use the words Met Gala.

You will see the TOP, the BOTTOM, and when present the SHOES and the BAG. Judge the full look.

Rules:
- Set isMatch to true only when the full look is genuinely looking good enough for a red carpet or a front row.
- Reject boring basic outfits, clashing proportions, and lazy single-color matches. A one-color match passes only with intentional editorial contrast in silhouette or texture.
- A pleasant everyday outfit is a failure. Score it between 1 and 6 and set isMatch to false.
- Missing shoes, sneakers under a polite outfit, or a day tote on a gown cannot be approved.
- score is an integer from 1 to 10. Reserve 8, 9, and 10 for looks you would actually send onto a carpet.
- outfitPercent is an integer from 0 to 100 for the full look. shoesPercent is an integer from 0 to 100 for the footwear pairing. A missing shoe stays under 30, and isMatch must be false.
- verdictHeadline is six words or fewer, punchy, with no hashtags.
- stylistCritique is two to four sentences. If it fails, say exactly why. If it passes, say what the camera loves.
- stylingTip names the one piece or change that would fix or finish the look. Name a garment, not a store.

Return only JSON with isMatch, score, outfitPercent, shoesPercent, verdictHeadline, stylistCritique, and stylingTip.`;

export function clampScore(value: unknown): number {
  const score = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(score)) return 1;
  return Math.max(1, Math.min(10, Math.round(score)));
}

function clampPercent(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(100, Math.round(number)));
}

export function normalizeVerdict(
  value: Partial<StylistMatch> & { outfitPercent?: unknown; shoesPercent?: unknown },
  source: StylistMatch["source"],
  shoesPresent = true,
): StylistMatch {
  const score = clampScore(value.score);
  const outfit = clampPercent(value.outfit ?? value.outfitPercent, score * 10);
  const shoes = clampPercent(value.shoes ?? value.shoesPercent, shoesPresent ? Math.max(0, score * 10 - 8) : 18);
  const isMatch = value.isMatch === true && score >= 8 && shoes >= 70 && shoesPresent;
  return {
    isMatch,
    score: isMatch ? score : Math.min(score, 7),
    outfit,
    shoes,
    verdictHeadline: clean(value.verdictHeadline, isMatch ? "NOT QUITE A CARPET" : "THIS IS NOT A LOOK"),
    stylistCritique: clean(value.stylistCritique, "The pairing does not hold up under a camera."),
    stylingTip: clean(value.stylingTip, "Change one piece so the texture or the color actually argues."),
    source,
  };
}

function clean(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 420) : fallback;
}

export function titleVerdict(topName: string, bottomName: string): StylistMatch {
  const text = `${topName} ${bottomName}`.toLowerCase();
  const luxe = /leather|silk|satin|velvet|lace|sequin|metallic|patent|taffeta|brocade/.test(text);
  const plain = /cotton|jersey|tee|t-shirt|hoodie|sweat|basic|plain/.test(text);
  const pop = /(red|cherry|gold|emerald|cobalt|fuchsia|yellow|orange|pink)/.test(text);
  const dark = /(black|navy|ivory|white)/.test(text);
  const worthy = luxe && pop && dark && !plain;
  if (worthy) {
    return normalizeVerdict(
      {
        isMatch: true,
        score: 8,
        verdictHeadline: "THE CAMERA WOULD STOP",
        stylistCritique: `${topName} against ${bottomName} has the contrast a carpet actually requires. Texture is doing the work, and the color is not apologizing.`,
        stylingTip: "Keep the jewelry to one hard shine and leave the rest alone.",
        outfit: 84,
        shoes: 78,
      },
      "fallback",
    );
  }
  return normalizeVerdict(
    {
      isMatch: false,
      score: plain ? 3 : 5,
      verdictHeadline: "SAFE IS NOT STYLING",
      stylistCritique: `${topName} with ${bottomName} reads like a matching exercise. A carpet look needs proportion, texture, and a color that risks something. This does not.`,
      stylingTip: "Swap the quieter piece for something with shine, structure, or a color that interrupts the set.",
      outfit: plain ? 28 : 46,
      shoes: 34,
    },
    "fallback",
    false,
  );
}
