import type { Category } from "@/lib/types";

export const SHUFFLE_LABEL = "All Brands (Shuffle)";

export const BRANDS = [
  "Chanel",
  "Dior",
  "Louis Vuitton",
  "Prada",
  "Miu Miu",
  "Gucci",
  "Saint Laurent",
  "Balenciaga",
  "Versace",
  "Valentino",
  "Givenchy",
  "Fendi",
  "Bottega Veneta",
  "Loewe",
  "Celine",
  "Hermès",
  "Burberry",
  "Alexander McQueen",
  "Schiaparelli",
  "Maison Margiela",
  "Rick Owens",
  "Jean Paul Gaultier",
  "Vivienne Westwood",
  "Mugler",
  "Alaïa",
  "Tom Ford",
  "Giorgio Armani",
  "Dolce & Gabbana",
  "Balmain",
  "Oscar de la Renta",
  "Carolina Herrera",
  "Chloé",
  "Stella McCartney",
  "Isabel Marant",
  "Jacquemus",
  "Coperni",
  "Acne Studios",
  "Off-White",
  "Diesel",
  "Marine Serre",
  "Blumarine",
  "Christian Louboutin",
  "Jimmy Choo",
  "Manolo Blahnik",
  "Gianvito Rossi",
  "Amina Muaddi",
  "Mach & Mach",
  "Roger Vivier",
  "Stuart Weitzman",
  "Nike",
  "Jordan",
  "Adidas",
  "Salomon",
  "New Balance",
  "Dr. Martens",
  "Timberland",
  "Converse",
  "Chrome Hearts",
  "Supreme",
  "Fear of God",
  "Stone Island",
] as const;

export const STREET_BRANDS = [
  "Nike",
  "Jordan",
  "Adidas",
  "Salomon",
  "New Balance",
  "Dr. Martens",
  "Timberland",
  "Converse",
  "Supreme",
  "Fear of God",
  "Stone Island",
  "Off-White",
  "Diesel",
] as const;

const FOOTWEAR = [
  "Christian Louboutin",
  "Jimmy Choo",
  "Manolo Blahnik",
  "Gianvito Rossi",
  "Amina Muaddi",
  "Mach & Mach",
  "Roger Vivier",
  "Stuart Weitzman",
  "Nike",
  "Jordan",
  "Adidas",
  "Salomon",
  "New Balance",
  "Dr. Martens",
] as const;

const TOP_NOUNS = ["shirt", "jacket", "corset", "blouse", "sweater"];
const BOTTOM_NOUNS = ["trousers", "skirt", "jeans"];
const SHOE_NOUNS = ["heels", "boots", "loafers", "pumps", "sandals"];
const STREET_SHOE_NOUNS = ["sneakers", "boots"];
const BAG_NOUNS = ["bag", "purse"];

export function isStreetBrand(name: string): boolean {
  return STREET_BRANDS.some((brand) => brand.toLowerCase() === name.toLowerCase());
}

export function canonicalBrand(value?: string | null): string | null {
  const text = value?.trim() ?? "";
  if (!text || /^all\b/i.test(text)) return null;
  const known = BRANDS.find((name) => name.toLowerCase() === text.toLowerCase());
  return known ?? null;
}

export function brandsFor(page: number, brand?: string | null): string[] {
  const named = canonicalBrand(brand);
  if (named) return [named];
  const index = Math.abs(page) % BRANDS.length;
  return [0, 7, 13, 19].map((step) => BRANDS[(index + step) % BRANDS.length] ?? BRANDS[0]);
}

export function categoriesForNav(nav: string): Array<"top" | "bottom" | "shoes" | "bag"> {
  const name = nav.toUpperCase();
  if (name === "SHOES") return ["shoes"];
  if (name === "BAGS" || name === "ACCESSORIES") return ["bag"];
  return ["top", "bottom", "shoes", "bag"];
}

function productLine(brand: string, noun: string, variant: number): string {
  return variant % 2 === 0
    ? `${brand} ${noun} isolated white background flat lay`
    : `${brand} ${noun} product shot no model`;
}

export function productQuery(brand: string, category: "top" | "bottom" | "shoes" | "bag"): string {
  const noun = category === "top" ? "shirt" : category === "bottom" ? "trousers" : category === "shoes" ? "shoes" : "bag";
  return productLine(brand, noun, 0);
}

function spreadHouses(page: number, named: string | null, count: number, pool: readonly string[]): string[] {
  if (named) return Array.from({ length: count }, () => named);
  const start = Math.abs(page) % pool.length;
  return Array.from({ length: count }, (_, step) => pool[(start + step * 3) % pool.length] ?? pool[0] ?? "Prada");
}

export function feedJobs(nav: string, page = 0, brand?: string | null, shift = 0): { query: string; category: Category }[] {
  const named = canonicalBrand(brand);
  const index = Math.abs(page + shift);
  const name = nav.toUpperCase();
  const clothing = name !== "SHOES" && name !== "BAGS" && name !== "ACCESSORIES";
  const boysLead = index % 2 === 0;
  const lead = boysLead ? "men's" : "women's";
  const opposite = boysLead ? "women's" : "men's";
  const jobs: { query: string; category: Category }[] = [];
  if (clothing) {
    spreadHouses(index, named, 4, BRANDS).forEach((house, step) => {
      const noun = TOP_NOUNS[(index + step) % TOP_NOUNS.length] ?? "shirt";
      jobs.push({ query: productLine(house, `${step % 2 === 0 ? lead : opposite} ${noun}`, index + step), category: "top" });
    });
    const bottomNouns = ["trousers", "jeans", "shorts"];
    spreadHouses(index + 2, named, 3, BRANDS).forEach((house, step) => {
      jobs.push({ query: productLine(house, `${step % 2 === 0 ? opposite : lead} ${bottomNouns[step] ?? "trousers"}`, index + step), category: "bottom" });
    });
  }
  if (clothing || name === "SHOES") {
    spreadHouses(index, named, 6, FOOTWEAR).forEach((house, step) => {
      const noun = isStreetBrand(house) ? STREET_SHOE_NOUNS[(index + step) % STREET_SHOE_NOUNS.length] : SHOE_NOUNS[(index + step) % SHOE_NOUNS.length];
      const who = step % 2 === 0 ? lead : opposite;
      jobs.push({ query: productLine(house, `${who} ${noun}`, index + step), category: "shoes" });
    });
  }
  if (clothing || name === "BAGS") {
    spreadHouses(index + 4, named, 2, BRANDS).forEach((house, step) => {
      jobs.push({ query: productLine(house, BAG_NOUNS[(index + step) % BAG_NOUNS.length] ?? "bag", index + step), category: "bag" });
    });
  }
  if (clothing || name === "ACCESSORIES") {
    const headNouns = ["hat", "cap", "headband"];
    spreadHouses(index + 1, named, 3, BRANDS).forEach((house, step) => {
      jobs.push({ query: productLine(house, headNouns[step] ?? "hat", index + step), category: "accessory" });
    });
  }
  return jobs;
}

const TYPE_RULES: { pattern: RegExp; category: Category }[] = [
  { pattern: /\b(shoes?|sneakers?|heels?|stilettos?|boots?|loafers?|sandals?|pumps?|mules?|trainers?)\b/i, category: "shoes" },
  { pattern: /\b(jeans|trousers|pants|skirts?|shorts|bottoms?)\b/i, category: "bottom" },
  { pattern: /\b(handbags?|purses?|totes?|clutch(?:es)?|bags?)\b/i, category: "bag" },
  { pattern: /\b(hats?|caps?|beanies?|berets?)\b/i, category: "accessory" },
  { pattern: /\b(t-?shirts?|tees?|tops?|shirts?|blouses?|hoodies?|jackets?|sweaters?|coats?)\b/i, category: "top" },
];

export function categoryFromSearch(text: string): Category | null {
  const found = TYPE_RULES.find((rule) => rule.pattern.test(text));
  return found?.category ?? null;
}

function nounIn(text: string, category: Category): string {
  const matched = TYPE_RULES.find((rule) => rule.category === category && rule.pattern.test(text));
  const word = matched ? (text.match(matched.pattern)?.[0] ?? "") : "";
  if (word) return word.toLowerCase().replace(/^tshirt/, "t-shirt").replace(/^tshirts/, "t-shirts");
  if (category === "shoes") return "shoes";
  if (category === "bottom") return "jeans";
  if (category === "bag") return "bag";
  if (category === "accessory") return "hat";
  return "t-shirt";
}

export function searchJobs(text: string): { query: string; category: Category }[] {
  const category = categoryFromSearch(text) ?? "top";
  const named = [...BRANDS].sort((a, b) => b.length - a.length).find((name) => text.toLowerCase().includes(name.toLowerCase()));
  const noun = nounIn(text, category);
  if (!categoryFromSearch(text) && !named) {
    return [{ query: `${text} isolated white background flat lay product photo`, category }];
  }
  const pool = category === "shoes" ? [...FOOTWEAR] : [...BRANDS];
  const houses = named ? [named, named, named, named, named, named] : pool.filter((_, index) => index % 4 === 0).slice(0, 6);
  const siblings: Record<Category, string[]> = {
    shoes: ["sneakers", "heels", "boots", "loafers"],
    bottom: ["jeans", "trousers", "skirt"],
    top: ["t-shirt", "hoodie", "jacket"],
    bag: ["handbag", "tote"],
    accessory: ["cap", "beanie"],
  };
  const generic = /^(shoes?|tops?|bottoms?|bags?|t-?shirts?)$/i.test(noun);
  return houses.slice(0, 6).map((house, step) => ({
    query: productLine(house, !generic || step === 0 ? noun : (siblings[category][step % siblings[category].length] ?? noun), step),
    category,
  }));
}
