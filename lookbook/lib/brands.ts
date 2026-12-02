import type { Category } from "@/lib/types";

export const SHUFFLE_LABEL = "All Famous Brands (Shuffle)";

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

export function feedJobs(nav: string, page = 0, brand?: string | null, shift = 0): { query: string; category: Category }[] {
  const named = canonicalBrand(brand);
  const index = Math.abs(page + shift);
  const houses = named ? [named, named, named, named] : brandsFor(index);
  const boysLead = index % 2 === 0;
  const lead = boysLead ? "men's" : "women's";
  const opposite = boysLead ? "women's" : "men's";
  const street = STREET_BRANDS[index % STREET_BRANDS.length] ?? "Nike";
  const jobs: { query: string; category: Category }[] = [];
  for (const category of categoriesForNav(nav)) {
    if (category === "top") {
      jobs.push({ query: productLine(houses[0] ?? "Prada", `${lead} ${TOP_NOUNS[index % TOP_NOUNS.length]}`, index), category });
      jobs.push({ query: productLine(named ?? street, `${opposite} shirt`, index + 1), category });
    } else if (category === "bottom") {
      jobs.push({ query: productLine(houses[1] ?? houses[0] ?? "Prada", `${opposite} ${BOTTOM_NOUNS[index % BOTTOM_NOUNS.length]}`, index), category });
    } else if (category === "shoes") {
      const first = named ?? FOOTWEAR[index % FOOTWEAR.length] ?? "Prada";
      const second = named ?? FOOTWEAR[(index + 5) % FOOTWEAR.length] ?? first;
      const nounFor = (house: string, step: number) => (isStreetBrand(house) ? STREET_SHOE_NOUNS[step % STREET_SHOE_NOUNS.length] : SHOE_NOUNS[step % SHOE_NOUNS.length]);
      jobs.push({ query: productLine(first, `${lead} ${nounFor(first, index)}`, index), category });
      if (nav.toUpperCase() === "SHOES" || first !== second) {
        jobs.push({ query: productLine(second, `${opposite} ${nounFor(second, index + 2)}`, index + 1), category });
      }
    } else {
      jobs.push({ query: productLine(houses[2] ?? houses[0] ?? "Prada", BAG_NOUNS[index % BAG_NOUNS.length], index), category });
    }
  }
  return jobs;
}
