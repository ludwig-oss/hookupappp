import type { Garment } from "@/lib/types";

const NAV_SEARCH: Record<string, { top: string; bottom: string } | { single: string }> = {
  SPOTLIGHT: {
    top: "Miu Miu Prada Versace Chanel Jacquemus Saint Laurent designer shirt jacket flat lay white background",
    bottom: "Miu Miu Prada Versace Chanel Jacquemus Saint Laurent designer skirt trousers flat lay white background",
  },
  NEW: {
    top: "new season designer shirt jacket blouse flat lay product photo white background",
    bottom: "new season designer skirt trousers pants flat lay product photo white background",
  },
  CLOTHING: {
    top: "designer shirt jacket blouse flat lay product photo white background",
    bottom: "designer skirt trousers pants flat lay product photo white background",
  },
  DESIGNERS: {
    top: "Miu Miu Prada Chanel Dior Saint Laurent designer top product photo white background",
    bottom: "Miu Miu Prada Chanel Dior Saint Laurent designer skirt pants product photo white background",
  },
  OCCASIONS: {
    top: "designer evening blouse jacket occasion flat lay white background",
    bottom: "designer evening skirt trousers occasion flat lay white background",
  },
  SALE: {
    top: "designer sale shirt jacket flat lay white background",
    bottom: "designer sale skirt jeans flat lay white background",
  },
  SHOES: { single: "Prada Miu Miu Chanel designer heels slingback pumps product photo white background" },
  BAGS: { single: "Prada Chanel designer leather handbag product photo white background" },
  ACCESSORIES: { single: "designer silk scarf jewelry accessory product photo white background" },
};

export function queriesForNav(nav: string): { query: string; category: Garment["category"] }[] {
  const entry = NAV_SEARCH[nav] ?? NAV_SEARCH.SPOTLIGHT;
  if ("single" in entry) {
    const category = nav === "SHOES" ? "shoes" : nav === "BAGS" ? "bag" : "accessory";
    return [{ query: entry.single, category }];
  }
  return [
    { query: entry.top, category: "top" },
    { query: entry.bottom, category: "bottom" },
  ];
}

export function itemsForNav(nav: string, items: Garment[]): Garment[] {
  switch (nav) {
    case "SHOES":
      return items.filter((item) => item.category === "shoes");
    case "BAGS":
      return items.filter((item) => item.category === "bag");
    case "ACCESSORIES":
      return items.filter((item) => item.category === "accessory");
    case "CLOTHING":
    case "SPOTLIGHT":
    case "NEW":
    case "DESIGNERS":
    case "OCCASIONS":
    case "SALE":
      return items.filter((item) => item.category === "top" || item.category === "bottom");
    default:
      return items.filter((item) => item.category === "top" || item.category === "bottom");
  }
}
