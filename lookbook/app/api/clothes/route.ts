import { NextResponse } from "next/server";
import { queriesForNav } from "@/lib/catalog";
import { balanceCategories, designerFrom, guessCategory, makeGarment } from "@/lib/garments";
import type { Category, Garment, SearchHit } from "@/lib/types";

type SerpImage = {
  title?: string;
  original?: string;
  thumbnail?: string;
};

async function searchWeb(query: string): Promise<SearchHit[] | null> {
  const key = process.env.SERPAPI_API_KEY;
  if (!key) return null;
  const ask = async (whiteOnly: boolean) => {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google_images");
    url.searchParams.set("q", query);
    url.searchParams.set("safe", "active");
    url.searchParams.set("ijn", "0");
    url.searchParams.set("api_key", key);
    if (whiteOnly) url.searchParams.set("tbs", "ic:specific,isc:white");
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) return [];
    const data = (await response.json()) as { images_results?: SerpImage[]; error?: string };
    if (data.error) return [];
    return (data.images_results ?? [])
      .map((hit) => ({
        title: (hit.title || "Designer piece").replace(/\s+/g, " ").slice(0, 80),
        image: hit.original || hit.thumbnail || "",
      }))
      .filter((hit) => /^https:\/\//i.test(hit.image))
      .slice(0, 8);
  };
  const white = await ask(true);
  if (white.length) return white;
  const open = await ask(false);
  return open.length ? open : null;
}

function hitsToGarments(hits: SearchHit[], category: Category, fromQuery: boolean): Garment[] {
  return hits.map((hit, index) =>
    makeGarment({
      src: hit.image,
      name: hit.title,
      category: fromQuery ? guessCategory(hit.title, index) : category,
      designer: designerFrom(hit.title),
      prefix: "web",
    }),
  );
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const nav = (params.get("nav")?.trim() || "SPOTLIGHT").toUpperCase();
  const categoryParam = params.get("category")?.trim().toLowerCase();

  if (query.length > 120) {
    return NextResponse.json({ items: [], results: [], error: "Keep the search under 120 characters." }, { status: 400 });
  }
  if (!process.env.SERPAPI_API_KEY) {
    return NextResponse.json({
      items: [],
      results: [],
      source: "none",
      error: "Add SERPAPI_API_KEY for live search, or import a Pinterest board.",
    });
  }

  const jobs: { query: string; category: Category }[] = query
    ? [{ query: `${query} designer flat lay product photo white background`, category: categoryParam === "bottom" ? "bottom" : categoryParam === "top" ? "top" : "top" }]
    : categoryParam === "top" || categoryParam === "bottom"
      ? queriesForNav("CLOTHING").filter((job) => job.category === categoryParam)
      : queriesForNav(nav);

  try {
    const batches = await Promise.all(
      jobs.map(async (job) => {
        const hits = (await searchWeb(job.query)) ?? [];
        const fromQuery = Boolean(query) && categoryParam !== "top" && categoryParam !== "bottom";
        return { hits, items: hitsToGarments(hits, job.category, fromQuery) };
      }),
    );
    const seen = new Set<string>();
    const deduped = batches
      .flatMap((batch) => batch.items)
      .filter((item) => {
        if (seen.has(item.src)) return false;
        seen.add(item.src);
        return true;
      });
    const items = categoryParam === "top" || categoryParam === "bottom" ? deduped : balanceCategories(deduped);
    const results = batches.flatMap((batch) => batch.hits);
    return NextResponse.json({
      items,
      results,
      source: "serpapi",
      error: items.length ? undefined : "No product photos came back for that search.",
    });
  } catch {
    return NextResponse.json(
      { items: [], results: [], source: "serpapi", error: "The live search did not answer." },
      { status: 502 },
    );
  }
}
