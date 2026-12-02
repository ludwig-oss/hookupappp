import { NextResponse } from "next/server";
import { feedJobs, searchJobs } from "@/lib/brands";
import { personaShift } from "@/lib/lookKey";
import { makeGarment, mentionsBrand, pieceFromSearch } from "@/lib/garments";
import { imageRatio } from "@/lib/imageSize";
import { searchImages } from "@/lib/webSearch";
import type { Category, Garment, SearchHit } from "@/lib/types";

async function hitsToGarments(hits: SearchHit[], category: Category | null, queryText: string): Promise<Garment[]> {
  const checked = await Promise.all(
    hits.map(async (hit) => {
      const titledHouse = mentionsBrand(hit.title);
      const house = titledHouse ?? mentionsBrand(queryText);
      if (!house) return null;
      const ratio = hit.ratio ?? (await imageRatio(hit.image));
      const piece = pieceFromSearch(hit.title, hit.image, ratio, Boolean(hit.pin), category);
      if (!piece) return null;
      const named = pieceFromSearch(hit.title, hit.image, ratio, Boolean(hit.pin), null);
      if (!named && !titledHouse) return null;
      return makeGarment({
        src: hit.image,
        name: hit.title,
        category: piece,
        designer: house,
        prefix: "web",
      });
    }),
  );
  return checked.filter((item): item is Garment => Boolean(item));
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const nav = (params.get("nav")?.trim() || "CLOTHING").toUpperCase();
  const categoryParam = params.get("category")?.trim().toLowerCase();
  const brand = params.get("brand")?.trim() ?? "";
  const persona = params.get("persona")?.trim() ?? "";
  const page = Math.max(0, Math.min(8, Number(params.get("page")) || 0));
  const shift = persona ? personaShift(persona) : 0;

  if (query.length > 120) {
    return NextResponse.json({ items: [], results: [], error: "Keep the search under 120 characters." }, { status: 400 });
  }

  const forced = categoryParam === "bottom" || categoryParam === "shoes" || categoryParam === "top" || categoryParam === "bag" ? (categoryParam as Category) : null;
  const jobs = query ? (forced ? searchJobs(query).map((job) => ({ ...job, category: forced })) : searchJobs(query)) : feedJobs(nav, page, brand, shift);

  try {
    const batches = await Promise.all(
      jobs.map(async (job) => {
        const found = await searchImages(job.query, page);
        return { ...found, items: await hitsToGarments(found.hits, job.category, job.query) };
      }),
    );
    const seen = new Set<string>();
    const items = batches
      .flatMap((batch) => batch.items)
      .filter((item) => {
        if (seen.has(item.src)) return false;
        seen.add(item.src);
        return true;
      });
    const source = batches.some((batch) => batch.source === "serpapi") ? "serpapi" : "web";
    return NextResponse.json({
      items,
      results: batches.flatMap((batch) => batch.hits),
      source,
      page,
      queries: jobs.map((job) => job.query),
      error: items.length ? undefined : "No isolated clothes, shoes, or bags came back. Pull again for another brand.",
    });
  } catch {
    return NextResponse.json({ items: [], results: [], source: "web", error: "The image search did not answer." }, { status: 502 });
  }
}
