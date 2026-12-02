import { BRANDS } from "@/lib/brands";
import type { Category, Garment, Volume } from "@/lib/types";

export const TRY_ON: Record<Category, Garment["tryOn"]> = {
  top: { top: "16%", left: "22%", width: "56%" },
  bottom: { top: "34%", left: "28%", width: "44%" },
  shoes: { top: "80%", left: "28%", width: "44%" },
  bag: { top: "40%", left: "64%", width: "24%" },
  accessory: { top: "16%", left: "58%", width: "22%" },
};

const BOTTOM_WORDS = /\b(pants|jeans|skirts?|shorts|trousers|leggings)\b/i;
const TOP_WORDS = /\b(tops?|t-?shirts?|tees?|shirts?|blouses?|corsets?|jackets?|blazers?|sweaters?|hoodies?|coats?|dresses?)\b/i;
const SHOE_WORDS = /\b(heels?|stilettos?|boots?|sneakers?|trainers?|runners?|loafers?|sandals?|pumps?|mules?|clogs?|slippers?|espadrilles?|wedges?|brogues?|slingbacks?|footwear|shoes?)\b/i;
const BAG_WORDS = /\b(bags?|purses?|totes?|clutch(?:es)?|handbags?|crossbody|crossbodies)\b/i;
const HEAD_WORDS = /\b(hats?|caps?|berets?|beanies?|headpieces?|headbands?|visors?|fascinators?|bucket hats?)\b/i;
const BLOCKED = /\b(workshops?|studios?|interiors?|rooms?|quotes?|wallpapers?|memes?|recipes?|makeup|skincare|hairs?|nails?|tutorials?|selfies?|portraits?|ootds?|runways?|campaigns?|lookbooks?|blogs?|wearing|street\s?-?styles?|illustrations?|stock images?|stock photos?|vectors?|cliparts?|watermarks?)\b/i;

export function garmentId(prefix: string, src: string): string {
  let hash = 0;
  for (const char of src) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return `${prefix}-${hash.toString(36)}`;
}

function withoutBrands(text: string): string {
  return BRANDS.reduce((value, name) => value.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), " "), text);
}

const JUNK_URL = /banner|logo|article|blog/i;

export function isBanner(ratio?: number | null): boolean {
  return ratio != null && ratio > 1.2;
}

export function junkImageUrl(src: string): boolean {
  return JUNK_URL.test(src);
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ");
}

export function mentionsBrand(text: string): string | null {
  const folded = fold(text);
  const found = [...BRANDS].sort((a, b) => b.length - a.length).find((name) => folded.includes(fold(name)));
  return found ?? null;
}

export function classifyPiece(text: string, ratio?: number | null, maxRatio = 1.2): Category | null {
  if (ratio != null && ratio > maxRatio) return null;
  if (BLOCKED.test(withoutBrands(text))) return null;
  const head = HEAD_WORDS.test(text);
  const bag = BAG_WORDS.test(text);
  const shoe = SHOE_WORDS.test(text);
  const bottom = BOTTOM_WORDS.test(text);
  const top = TOP_WORDS.test(text);
  const dressShoe = shoe && top && !bottom && !bag && !head && /\bdresses?\b/i.test(text) && !/\b(tops?|shirts?|blouses?|corsets?|jackets?|blazers?|sweaters?|hoodies?|coats?)\b/i.test(text);
  if (dressShoe) return "shoes";
  if (Number(head) + Number(bag) + Number(shoe) + Number(bottom) + Number(top) !== 1) return null;
  if (head) return "accessory";
  if (bag) return "bag";
  if (shoe) return "shoes";
  if (bottom) return "bottom";
  return "top";
}

function hostAllowed(src: string, allowPins: boolean): boolean {
  let host = "";
  try {
    host = new URL(src).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (!allowPins && (host.includes("pinimg.com") || host.includes("instagram.com") || host.includes("fbcdn"))) return false;
  if (junkImageUrl(src)) return false;
  if (host.endsWith("prada.com") && /_MD/i.test(src)) return false;
  if (/\/(lookbook|editorial|campaign|runway|street-style)\//i.test(src)) return false;
  return true;
}

function conflictsWith(text: string, expected: Category): boolean {
  if (expected !== "shoes" && SHOE_WORDS.test(text)) return true;
  if (expected !== "bottom" && BOTTOM_WORDS.test(text)) return true;
  if (expected !== "bag" && BAG_WORDS.test(text)) return true;
  if (expected !== "accessory" && HEAD_WORDS.test(text)) return true;
  if (expected !== "top" && TOP_WORDS.test(text)) return true;
  return false;
}

export function isolatedCategory(title: string, src: string, ratio?: number | null, allowPins = false): Category | null {
  const category = classifyPiece(title, ratio);
  if (!category || !hostAllowed(src, allowPins)) return null;
  return category;
}

export function isShoeTitle(text: string): boolean {
  return SHOE_WORDS.test(text);
}

export function pieceFromSearch(title: string, src: string, ratio: number | null | undefined, allowPins: boolean, expected: Category | null): Category | null {
  if (!hostAllowed(src, allowPins)) return null;
  const maxRatio = expected === "shoes" || expected === "bottom" ? 2.4 : 1.2;
  const found = classifyPiece(title, ratio, maxRatio);
  if (found) return expected && found !== expected ? null : found;
  if (expected !== "shoes" || (ratio != null && ratio > maxRatio)) return null;
  if (BLOCKED.test(withoutBrands(title)) || conflictsWith(title, "shoes")) return null;
  return "shoes";
}

export function fashionText(text: string): boolean {
  if (BLOCKED.test(withoutBrands(text))) return false;
  return Boolean(mentionsBrand(text) || classifyPiece(text));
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
  return mentionsBrand(title) ?? "Designer";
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
