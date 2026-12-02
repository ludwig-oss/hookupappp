import type { Category, Garment, Volume } from "@/lib/types";

export const TRY_ON: Record<Category, Garment["tryOn"]> = {
  top: { top: "16%", left: "22%", width: "56%" },
  bottom: { top: "34%", left: "28%", width: "44%" },
  shoes: { top: "80%", left: "28%", width: "44%" },
  bag: { top: "40%", left: "64%", width: "24%" },
  accessory: { top: "16%", left: "58%", width: "22%" },
};

const BOTTOM_WORDS = /\b(skirts?|pants|trousers|jeans|denim|shorts|culottes|leggings|minis|bottoms?)\b/i;
const TOP_WORDS = /\b(shirts?|tops?|blouses?|jackets?|blazers?|coats?|sweaters?|knits?|cardigans?|tees?|t-shirts?|hoodies?|bustiers?|corsets?|tanks?|polos?|dresses?|gowns?)\b/i;
const SHOE_WORDS = /\b(shoes?|heels?|pumps?|boots?|sneakers?|loafers?|sandals?|slingbacks?|mules?|stilettos?|footwear|trainers?)\b/i;
const FASHION_WORDS = /\b(outfit|runway|editorial|ootd|lookbook|flat lay|flat-lay|street style|streetstyle|ensemble|separates)\b/i;

export function garmentId(prefix: string, src: string): string {
  let hash = 0;
  for (const char of src) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return `${prefix}-${hash.toString(36)}`;
}

export function classifyPiece(text: string, ratio?: number | null): Category | null {
  const shoe = SHOE_WORDS.test(text);
  const bottom = BOTTOM_WORDS.test(text);
  const top = TOP_WORDS.test(text);
  if (shoe && !bottom && !top) return "shoes";
  if (bottom && !top && !shoe) return "bottom";
  if (top && !bottom && !shoe) return "top";
  if (shoe) return "shoes";
  if (bottom && !top) return "bottom";
  if (top && !bottom) return "top";
  if (!FASHION_WORDS.test(text) || ratio == null) return null;
  return ratioClass(ratio);
}

function ratioClass(ratio: number): Category {
  if (ratio >= 1.45) return "shoes";
  if (ratio <= 0.72) return "bottom";
  return "top";
}

export function guessCategory(text: string, index: number): Category {
  return classifyPiece(text) ?? (["top", "bottom", "shoes"] as const)[index % 3];
}

export function balanceCategories(items: Garment[]): Garment[] {
  const shoes = items.filter((item) => item.category === "shoes");
  const tops = items.filter((item) => item.category === "top");
  const bottoms = items.filter((item) => item.category === "bottom");
  if (tops.length && bottoms.length) return [...tops, ...bottoms, ...shoes];
  const pool = tops.length ? tops : bottoms;
  if (pool.length < 2) return [...pool, ...shoes];
  const half = Math.ceil(pool.length / 2);
  const split = pool.map((item, index) =>
    index < half ? { ...item, category: "top" as const, tryOn: TRY_ON.top } : { ...item, category: "bottom" as const, tryOn: TRY_ON.bottom },
  );
  return [...split, ...shoes];
}

export function makeGarment(input: {
  src: string;
  name: string;
  category: Category;
  designer?: string;
  prefix?: string;
}): Garment {
  return {
    id: garmentId(input.prefix ?? "web", input.src),
    name: input.name.replace(/\s+/g, " ").trim().slice(0, 80) || "Designer piece",
    category: input.category,
    src: input.src,
    designer: input.designer || designerFrom(input.name),
    colors: ["black"],
    volume: "balanced" satisfies Volume,
    tryOn: TRY_ON[input.category],
  };
}

export function designerFrom(title: string): string {
  const known = ["Miu Miu", "Prada", "Chanel", "Dior", "Versace", "Balenciaga", "Jacquemus", "Saint Laurent", "Reformation", "Mugler"];
  const found = known.find((name) => title.toLowerCase().includes(name.toLowerCase()));
  return found ?? "Designer";
}

export function imageLinks(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s,]+/gi) ?? [];
  const unique = new Set<string>();
  for (const raw of found) {
    const cleaned = raw.replace(/[)\]>"']+$/g, "");
    if (/^https:\/\//i.test(cleaned)) unique.add(cleaned);
  }
  return [...unique].slice(0, 40);
}
