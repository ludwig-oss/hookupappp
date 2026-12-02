import { editorialLook } from "@/lib/localStylist";
import { lookKey, personaShift } from "@/lib/lookKey";
import type { Garment } from "@/lib/types";

export type Mix = {
  top: Garment;
  bottom: Garment;
  shoe?: Garment;
  bag?: Garment;
  head?: Garment;
  key: string;
  outfit: number;
};

function lane(name: string): "men" | "women" | "" {
  if (/\b(women'?s|womens|woman)\b/i.test(name)) return "women";
  if (/\b(men'?s|mens|man|homme)\b/i.test(name)) return "men";
  return "";
}

function statement(name: string): boolean {
  return /\b(silk|satin|leather|lace|corset|logo|embellish|sequin|velvet|patent|crystal|metallic|blazer|heel|boot|designer)\b/i.test(name);
}

function plain(name: string): boolean {
  return /\b(cotton|jersey|tee|t-shirt|basic|mesh|sweat|plain)\b/i.test(name);
}

export function mixCandidates(items: Garment[], taken: Set<string>, persona: string): Mix[] {
  const tops = items.filter((item) => item.category === "top");
  const bottoms = items.filter((item) => item.category === "bottom");
  const shoes = items.filter((item) => item.category === "shoes");
  const bags = items.filter((item) => item.category === "bag");
  const heads = items.filter((item) => item.category === "accessory");
  const options: Mix[] = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      if (top.src === bottom.src) continue;
      const shoe = bestShoe(top, bottom, shoes);
      const bag = bags[options.length % Math.max(bags.length, 1)];
      const head = heads[options.length % Math.max(heads.length, 1)];
      const key = lookKey(top.src, bottom.src, shoe?.src ?? "", `${bag?.src ?? ""}:${head?.src ?? ""}`);
      if (taken.has(key)) continue;
      const scored = editorialLook(
        { name: top.name, designer: top.designer },
        { name: bottom.name, designer: bottom.designer },
        shoe ? { name: shoe.name, designer: shoe.designer } : undefined,
        bag ? { name: bag.name, designer: bag.designer } : undefined,
      );
      const genders = lane(top.name) && lane(bottom.name) && lane(top.name) !== lane(bottom.name);
      const contrast = (statement(top.name) && plain(bottom.name)) || (plain(top.name) && statement(bottom.name));
      options.push({ top, bottom, shoe, bag, head, key, outfit: scored.outfit + (genders ? 18 : 0) + (contrast ? 22 : 0) });
    }
  }
  const mixed = options.filter((option) => option.top.designer !== option.bottom.designer || option.top.designer === "Designer");
  const pool = mixed.length ? mixed : options;
  const standsOut = (option: Mix) => (statement(option.top.name) && plain(option.bottom.name)) || (plain(option.top.name) && statement(option.bottom.name));
  pool.sort((a, b) => Number(standsOut(b)) - Number(standsOut(a)) || b.outfit - a.outfit);
  if (pool.length < 2) return pool;
  const start = personaShift(persona) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)];
}

function bestShoe(top: Garment, bottom: Garment, shoes: Garment[]): Garment | undefined {
  let winner: Garment | undefined;
  let score = -1;
  for (const shoe of shoes) {
    const rated = editorialLook(
      { name: top.name, designer: top.designer },
      { name: bottom.name, designer: bottom.designer },
      { name: shoe.name, designer: shoe.designer },
    );
    if (rated.shoes > score) {
      score = rated.shoes;
      winner = shoe;
    }
  }
  return winner;
}
