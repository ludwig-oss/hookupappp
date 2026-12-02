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

const DESIGNERS = BRANDS.filter((name) => name !== "Nike" && name !== "Salomon");

export function categoriesForNav(nav: string): Array<"top" | "bottom" | "shoes" | "bag" | "accessory"> {
  const name = nav.toUpperCase();
  if (name === "SHOES") return ["shoes"];
  if (name === "BAGS") return ["bag"];
  if (name === "ACCESSORIES") return ["accessory"];
  return ["top", "bottom", "shoes", "bag", "accessory"];
}

export function productQuery(brand: string, category: "top" | "bottom" | "shoes" | "bag"): string {
  return `${brand} ${NOUN[category]} isolated white background flat lay`;
}

export function feedJobs(nav: string, page = 0, brand?: string | null, shift = 0): { query: string; category: Category }[] {
  const named = canonicalBrand(brand);
  const index = Math.abs(page + shift) % DESIGNERS.length;
  const house = named && named !== "Nike" && named !== "Salomon" ? named : (DESIGNERS[index] ?? "Prada");
  const other = DESIGNERS[(index + 7) % DESIGNERS.length] ?? house;
  const boysLead = (page + shift) % 2 === 0;
  const lead = boysLead ? "men's" : "women's";
  const opposite = boysLead ? "women's" : "men's";
  const jobs: { query: string; category: Category }[] = [];
  for (const category of categoriesForNav(nav)) {
    if (category === "top") {
      jobs.push({ query: `${house} ${lead} designer silk shirt product photo white background`, category });
      jobs.push({ query: `Nike ${opposite} cotton top product photo white background`, category });
    } else if (category === "bottom") {
      jobs.push({ query: `${other} ${opposite} designer leather trousers product photo white background`, category });
    } else if (category === "shoes") {
      jobs.push({ query: `${house} ${lead} designer shoes product photo white background`, category });
    } else if (category === "bag") {
      jobs.push({ query: `${other} designer handbag product photo white background`, category });
    } else {
      jobs.push({ query: `${house} designer hat headpiece product photo white background`, category });
    }
  }
  return jobs;
}
