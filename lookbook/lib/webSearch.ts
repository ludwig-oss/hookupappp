import type { Category, SearchHit } from "@/lib/types";

const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

type SerpImage = { title?: string; original?: string; thumbnail?: string };

async function searchSerp(query: string, page: number): Promise<SearchHit[] | null> {
  const key = process.env.SERPAPI_API_KEY;
  if (!key) return null;
  const ask = async (whiteOnly: boolean) => {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google_images");
    url.searchParams.set("q", query);
    url.searchParams.set("safe", "active");
    url.searchParams.set("ijn", String(page));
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

function decode(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function searchPublic(query: string, page: number): Promise<SearchHit[]> {
  const url = new URL("https://www.bing.com/images/async");
  url.searchParams.set("q", query);
  url.searchParams.set("first", String(page * 12 + 1));
  url.searchParams.set("count", "12");
  url.searchParams.set("adlt", "strict");
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": BROWSER, Accept: "text/html" },
  });
  if (!response.ok) return [];
  const html = await response.text();
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  const pattern = /murl&quot;:&quot;(https:[^&]+)&quot;[\s\S]{0,700}?&quot;t&quot;:&quot;([^&]{3,90})&quot;/g;
  for (const match of html.matchAll(pattern)) {
    const image = decode(match[1] ?? "");
    const title = decode(match[2] ?? "").replace(/\s+/g, " ").trim();
    if (!/^https:\/\//i.test(image) || seen.has(image) || !title) continue;
    seen.add(image);
    hits.push({ title: title.slice(0, 80), image });
    if (hits.length >= 8) break;
  }
  return hits;
}

export async function searchImages(query: string, page: number): Promise<{ hits: SearchHit[]; source: "serpapi" | "web" }> {
  const serp = await searchSerp(query, page);
  if (serp?.length) return { hits: serp, source: "serpapi" };
  const hits = await searchPublic(query, page);
  return { hits, source: "web" };
}

export function feedJobs(nav: string, category?: string): { query: string; category: Category }[] {
  const tops = { query: "high fashion designer shirt jacket blouse editorial flat lay", category: "top" as const };
  const bottoms = { query: "high fashion designer skirt trousers street style separates", category: "bottom" as const };
  const shoes = { query: "designer heels pumps boots slingback shoe flat lay", category: "shoes" as const };
  if (category === "top") return [tops];
  if (category === "bottom") return [bottoms];
  if (category === "shoes" || nav === "SHOES") return [shoes];
  return [tops, bottoms, shoes];
}
