import type { StylistMatch } from "@/lib/types";

export const STYLIST_PROMPT = `You are a brutally honest A-list celebrity red-carpet stylist working at Law Roach and Vogue editorial standard. You will see the TOP, the BOTTOM, and when present the SHOES and the BAG.

Rules:
- Never approve a lazy one-color outfit or a basic combination. A black tee with black pants is a failure. Cotton, jersey, and a plain logo tee do not reach a carpet.
- Set isMatch to true only when the proportions, textures, silhouette contrast, and the footwear and bag pairing are genuinely red-carpet, Met Gala, or front-row fashion week worthy.
- A pleasant everyday outfit is a failure. Set isMatch to false.
- Missing shoes, sneakers under a polite outfit, or a day tote on an evening look cannot be approved. shoesScore stays under 30 when the shoes are missing.
- outfitScore and shoesScore are integers from 0 to 100. Reserve 80 and above for a look you would actually send onto a carpet.
- verdictHeadline is six words or fewer, punchy, with no hashtags.
- stylistCritique is two to four sentences. If it fails, say exactly why. If it passes, say what the camera loves.
- fixTip names the one garment change that would fix or finish the look.

Return only JSON with isMatch, outfitScore, shoesScore, verdictHeadline, stylistCritique, and fixTip.`;

export function clampScore(value: unknown): number {
  const score = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(score)) return 1;
  return Math.max(1, Math.min(10, Math.round(score)));
}

function asPercent(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  const scaled = number > 0 && number <= 10 ? number * 10 : number;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

type RawVerdict = Partial<StylistMatch> & {
  outfitPercent?: unknown;
  shoesPercent?: unknown;
  outfitScore?: unknown;
  shoesScore?: unknown;
  fixTip?: unknown;
};

export function normalizeVerdict(value: RawVerdict, source: StylistMatch["source"], shoesPresent = true): StylistMatch {
  const outfit = asPercent(value.outfit ?? value.outfitScore ?? value.outfitPercent, 20);
  const shoes = asPercent(value.shoes ?? value.shoesScore ?? value.shoesPercent, shoesPresent ? 24 : 12);
  const score = clampScore(value.score ?? Math.max(1, Math.round(outfit / 10)));
  const isMatch = value.isMatch === true && score >= 8 && shoes >= 70 && shoesPresent;
  return {
    isMatch,
    score: isMatch ? score : Math.min(score, 7),
    outfit,
    shoes,
    verdictHeadline: clean(value.verdictHeadline, isMatch ? "NOT QUITE A CARPET" : "THIS IS NOT A LOOK"),
    stylistCritique: clean(value.stylistCritique, "The pairing does not hold up under a camera."),
    stylingTip: clean(value.stylingTip ?? value.fixTip, "Change one piece so the texture or the color actually argues."),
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
