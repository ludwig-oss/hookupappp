import { NextResponse } from "next/server";
import { classifyPiece, makeGarment } from "@/lib/garments";
import { feedJobs, searchImages } from "@/lib/webSearch";
import type { Category, Garment, SearchHit } from "@/lib/types";

function hitsToGarments(hits: SearchHit[], category: Category, free: boolean): Garment[] {
  const items: Garment[] = [];
  for (const hit of hits) {
    const guessed = classifyPiece(hit.title);
    const piece = free ? guessed : guessed && guessed !== category ? guessed : category;
    if (!piece || (piece !== "top" && piece !== "bottom" && piece !== "shoes")) continue;
    items.push(
      makeGarment({
        src: hit.image,
        name: hit.title,
        category: piece,
        prefix: "web",
      }),
    );
  }
  return items;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const nav = (params.get("nav")?.trim() || "CLOTHING").toUpperCase();
  const categoryParam = params.get("category")?.trim().toLowerCase();
  const page = Math.max(0, Math.min(8, Number(params.get("page")) || 0));

  if (query.length > 120) {
    return NextResponse.json({ items: [], results: [], error: "Keep the search under 120 characters." }, { status: 400 });
  }

  const jobs = query
    ? [{ query: `${query} designer clothing shoes flat lay`, category: (categoryParam === "bottom" || categoryParam === "shoes" || categoryParam === "top" ? categoryParam : "top") as Category }]
    : feedJobs(nav, categoryParam);

  try {
    const batches = await Promise.all(
      jobs.map(async (job) => {
        const found = await searchImages(job.query, page);
        return { ...found, items: hitsToGarments(found.hits, job.category, Boolean(query) && !categoryParam) };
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
      error: items.length ? undefined : "No clothes or shoes came back. Pull again for another batch.",
    });
  } catch {
    return NextResponse.json({ items: [], results: [], source: "web", error: "The image search did not answer." }, { status: 502 });
  }
}
