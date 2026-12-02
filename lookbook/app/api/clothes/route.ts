import { NextResponse } from "next/server";
import { itemsForNav, searchCatalog, searchForNav, wardrobeFile } from "@/lib/catalog";
import type { Category, Garment, SearchHit, Volume } from "@/lib/types";

type SerpImage = {
  title?: string;
  original?: string;
  thumbnail?: string;
};

const CATEGORY_BY_NAV: Record<string, Category> = {
  SHOES: "shoes",
  BAGS: "bag",
  ACCESSORIES: "accessory",
};

function asHit(item: Garment): SearchHit {
  return { title: `${item.designer} ${item.name}`, image: item.src };
}

async function searchWeb(query: string): Promise<SearchHit[] | null> {
  const key = process.env.SERPAPI_API_KEY;
  if (!key) return null;
  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "google_images");
  url.searchParams.set("q", `${query} fashion product photo isolated white background`);
  url.searchParams.set("safe", "active");
  url.searchParams.set("ijn", "0");
  url.searchParams.set("api_key", key);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) return null;
  const data = (await response.json()) as { images_results?: SerpImage[]; error?: string };
  if (data.error) return null;
  return (data.images_results ?? [])
    .map((hit) => ({
      title: (hit.title || "Designer piece").replace(/\s+/g, " ").slice(0, 80),
      image: hit.original || hit.thumbnail || "",
    }))
    .filter((hit) => /^https:\/\//i.test(hit.image))
    .slice(0, 12);
}

function hitsToGarments(hits: SearchHit[], nav: string): Garment[] {
  const category = CATEGORY_BY_NAV[nav] ?? (nav === "CLOTHING" ? "top" : "top");
  return hits.map((hit, index) => ({
    id: `web-${nav.toLowerCase()}-${index}-${hit.image.slice(-24).replace(/\W/g, "")}`,
    name: hit.title,
    category: nav === "CLOTHING" && index % 2 === 1 ? "bottom" : category,
    src: hit.image,
    designer: designerFrom(hit.title),
    colors: ["black"],
    volume: "balanced" as Volume,
    newest: nav === "NEW",
    sale: nav === "SALE",
    spotlight: nav === "SPOTLIGHT",
    tryOn:
      category === "shoes"
        ? { top: "80%", left: "28%", width: "44%" }
        : category === "bag"
          ? { top: "40%", left: "64%", width: "24%" }
          : category === "accessory"
            ? { top: "16%", left: "58%", width: "22%" }
            : category === "bottom" || (nav === "CLOTHING" && index % 2 === 1)
              ? { top: "34%", left: "28%", width: "44%" }
              : { top: "16%", left: "22%", width: "56%" },
  }));
}

function designerFrom(title: string): string {
  const known = ["Miu Miu", "Prada", "Chanel", "Dior", "Versace", "Balenciaga", "Jacquemus", "Saint Laurent", "Reformation", "Mugler"];
  const found = known.find((name) => title.toLowerCase().includes(name.toLowerCase()));
  return found ?? "Designer";
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const nav = (params.get("nav")?.trim() || "SPOTLIGHT").toUpperCase();

  if (query.length > 120) {
    return NextResponse.json({ items: [], results: [], error: "Keep the search under 120 characters." }, { status: 400 });
  }

  const catalogItems = query ? searchCatalog(query) : itemsForNav(nav);
  try {
    const web = await searchWeb(query || searchForNav(nav));
    if (web?.length) {
      const items = query ? [...catalogItems, ...hitsToGarments(web, nav)] : hitsToGarments(web, nav);
      const fallback = items.length ? items : catalogItems;
      return NextResponse.json({
        items: fallback.length ? fallback : wardrobeFile.items,
        results: web,
        source: "serpapi",
      });
    }
  } catch {
    // The curated designer catalog still fills the edit.
  }

  return NextResponse.json({
    items: catalogItems,
    results: catalogItems.map(asHit),
    source: "catalog",
    error: process.env.SERPAPI_API_KEY
      ? undefined
      : query
        ? "Showing the designer catalog. Add SERPAPI_API_KEY to search the live web, or paste an image URL."
        : undefined,
  });
}
