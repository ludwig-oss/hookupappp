import wardrobe from "@/data/wardrobe.json";
import type { Garment, WardrobeFile } from "@/lib/types";

export const wardrobeFile = wardrobe as WardrobeFile;

const NAV_SEARCH: Record<string, string> = {
  SPOTLIGHT: "Miu Miu Prada designer spotlight product photo white background",
  NEW: "new season Miu Miu Prada designer clothing product photo",
  CLOTHING: "designer shirt jacket skirt trousers product photo white background",
  SHOES: "Prada Miu Miu designer heels slingback pumps product photo",
  BAGS: "Prada designer leather handbag product photo white background",
  ACCESSORIES: "Prada silk scarf designer accessory product photo",
  DESIGNERS: "Miu Miu Prada Chanel Dior Saint Laurent designer product photo",
  OCCASIONS: "designer evening occasion outfit product photo",
  SALE: "designer sale clothing product photo white background",
};

export function searchForNav(nav: string): string {
  return NAV_SEARCH[nav] ?? NAV_SEARCH.SPOTLIGHT;
}

export function itemsForNav(nav: string, items: Garment[] = wardrobeFile.items): Garment[] {
  switch (nav) {
    case "NEW":
      return items.filter((item) => item.newest);
    case "SALE":
      return items.filter((item) => item.sale);
    case "SHOES":
      return items.filter((item) => item.category === "shoes");
    case "BAGS":
      return items.filter((item) => item.category === "bag");
    case "ACCESSORIES":
      return items.filter((item) => item.category === "accessory");
    case "OCCASIONS":
      return items.filter((item) => item.occasion);
    case "DESIGNERS":
      return items;
    case "CLOTHING":
      return items.filter((item) => item.category === "top" || item.category === "bottom");
    default:
      return items.filter((item) => item.spotlight || item.setId);
  }
}

export function searchCatalog(query: string, items: Garment[] = wardrobeFile.items): Garment[] {
  const needle = query.toLowerCase();
  return items.filter((item) =>
    `${item.name} ${item.designer} ${item.category} ${item.colors.join(" ")} ${item.occasion ?? ""}`
      .toLowerCase()
      .includes(needle),
  );
}
