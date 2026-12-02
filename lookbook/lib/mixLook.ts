import { editorialLook } from "@/lib/localStylist";
import { lookKey, personaShift } from "@/lib/lookKey";
import type { Garment } from "@/lib/types";

export type Mix = {
  top: Garment;
  bottom: Garment;
  shoe?: Garment;
  bag?: Garment;
  key: string;
  outfit: number;
};

export function mixCandidates(items: Garment[], taken: Set<string>, persona: string): Mix[] {
  const tops = items.filter((item) => item.category === "top");
  const bottoms = items.filter((item) => item.category === "bottom");
  const shoes = items.filter((item) => item.category === "shoes");
  const bags = items.filter((item) => item.category === "bag");
  const options: Mix[] = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      if (top.src === bottom.src) continue;
      const shoe = bestShoe(top, bottom, shoes);
      const bag = bags[0];
      const key = lookKey(top.src, bottom.src, shoe?.src ?? "", bag?.src ?? "");
      if (taken.has(key)) continue;
      const scored = editorialLook(
        { name: top.name, designer: top.designer },
        { name: bottom.name, designer: bottom.designer },
        shoe ? { name: shoe.name, designer: shoe.designer } : undefined,
        bag ? { name: bag.name, designer: bag.designer } : undefined,
      );
      options.push({ top, bottom, shoe, bag, key, outfit: scored.outfit });
    }
  }
  const mixed = options.filter((option) => option.top.designer !== option.bottom.designer || option.top.designer === "Designer");
  const pool = mixed.length ? mixed : options;
  pool.sort((a, b) => b.outfit - a.outfit);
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
