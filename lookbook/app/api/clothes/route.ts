import { NextResponse } from "next/server";
import type { SearchHit } from "@/lib/types";

type SerpImage = {
  title?: string;
  original?: string;
  thumbnail?: string;
};

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) {
    return NextResponse.json({ results: [], error: "Add a search term." }, { status: 400 });
  }
  if (query.length > 120) {
    return NextResponse.json({ results: [], error: "Keep the search under 120 characters." }, { status: 400 });
  }

  const key = process.env.SERPAPI_API_KEY;
  if (!key) {
    return NextResponse.json({
      results: [] as SearchHit[],
      error: "Add SERPAPI_API_KEY to search the web. A pasted image URL still goes straight into the carousel.",
    });
  }

  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "google_images");
  url.searchParams.set("q", `${query} fashion product photo isolated white background`);
  url.searchParams.set("safe", "active");
  url.searchParams.set("ijn", "0");
  url.searchParams.set("api_key", key);

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      return NextResponse.json(
        { results: [], error: "The image search did not answer. Paste a garment URL instead." },
        { status: 502 },
      );
    }
    const data = (await response.json()) as { images_results?: SerpImage[]; error?: string };
    if (data.error) {
      return NextResponse.json({ results: [], error: "The image search rejected that request." }, { status: 502 });
    }
    const results: SearchHit[] = (data.images_results ?? [])
      .map((hit) => ({
        title: (hit.title || "Web garment").replace(/\s+/g, " ").slice(0, 80),
        image: hit.original || hit.thumbnail || "",
      }))
      .filter((hit) => /^https?:\/\//i.test(hit.image))
      .slice(0, 12);

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { results: [], error: "The image search timed out. Paste a garment URL instead." },
      { status: 502 },
    );
  }
}
