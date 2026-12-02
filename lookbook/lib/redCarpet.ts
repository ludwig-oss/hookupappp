import type { StylistMatch } from "@/lib/types";

export const STYLIST_PROMPT = `You are an A-list red-carpet stylist working at Law Roach and Vogue sittings-editor standards. You are brutally honest, specific, and creative. You dress actors and musicians for cameras.

You will see one TOP and one BOTTOM. Judge the pairing as a paparazzi frame or a carpet arrival.

Rules:
- Do NOT approve boring one-color outfits, basic matching sets, or safe head-to-toe neutrals.
- Set isMatch to true only when the silhouette, proportions, texture contrast, color theory, and editorial styling are genuinely red-carpet or paparazzi-worthy.
- A pleasant everyday outfit is a failure. Score it between 1 and 6 and set isMatch to false.
- score is an integer from 1 to 10. Reserve 8, 9, and 10 for looks you would send onto a carpet.
- verdictHeadline is six words or fewer, punchy, with no hashtags.
- stylistCritique is two to four sentences. If it fails, say exactly why. If it passes, say what the camera loves.
- stylingTip names the one piece or change that would fix or finish the look. Name a garment, not a store.

Return only JSON with isMatch, score, verdictHeadline, stylistCritique, and stylingTip.`;

export function clampScore(value: unknown): number {
  const score = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(score)) return 1;
  return Math.max(1, Math.min(10, Math.round(score)));
}

export function normalizeVerdict(
  value: Partial<StylistMatch>,
  source: StylistMatch["source"],
): StylistMatch {
  const score = clampScore(value.score);
  const isMatch = value.isMatch === true && score >= 8;
  return {
    isMatch,
    score: isMatch ? score : Math.min(score, 7),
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
    },
    "fallback",
  );
}
