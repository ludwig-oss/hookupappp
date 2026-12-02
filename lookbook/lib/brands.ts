import type { Category } from "@/lib/types";

export const BRANDS = [
  "Miu Miu",
  "Prada",
  "Chanel",
  "Balenciaga",
  "Rick Owens",
  "Gucci",
  "Loewe",
  "Diesel",
  "Maison Margiela",
  "Coperni",
  "Acne Studios",
  "Jean Paul Gaultier",
  "Versace",
  "Saint Laurent",
  "Dior",
  "Bottega Veneta",
  "Vivienne Westwood",
  "Nike",
  "Salomon",
] as const;

const NOUN: Record<"top" | "bottom" | "shoes" | "bag", string> = {
  top: "top",
  bottom: "pants",
  shoes: "shoes",
  bag: "bag",
};

export function canonicalBrand(value?: string | null): string | null {
  const text = value?.trim() ?? "";
  if (!text || /^all( brands)?$/i.test(text)) return null;
  const known = BRANDS.find((name) => name.toLowerCase() === text.toLowerCase());
  return known ?? text.slice(0, 40);
}

export function brandsFor(page: number, brand?: string | null): string[] {
  const named = canonicalBrand(brand);
  if (named) return [named];
  const index = Math.abs(page) % BRANDS.length;
  const first = BRANDS[index] ?? BRANDS[0];
  const second = BRANDS[(index + 8) % BRANDS.length] ?? first;
  return first === second ? [first] : [first, second];
}

export function categoriesForNav(nav: string): Array<"top" | "bottom" | "shoes" | "bag"> {
  const name = nav.toUpperCase();
  if (name === "SHOES") return ["shoes"];
  if (name === "BAGS" || name === "ACCESSORIES") return ["bag"];
  return ["top", "bottom"];
}

export function productQuery(brand: string, category: "top" | "bottom" | "shoes" | "bag"): string {
  return `${brand} ${NOUN[category]} isolated white background flat lay`;
}

export function feedJobs(nav: string, page = 0, brand?: string | null): { query: string; category: Category }[] {
  const brands = brandsFor(page, brand);
  return categoriesForNav(nav).map((category, index) => ({
    query: productQuery(brands[index % brands.length] ?? brands[0] ?? "Prada", category),
    category,
  }));
}
