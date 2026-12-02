import { NextResponse } from "next/server";
import { feedJobs } from "@/lib/brands";
import { classifyPiece, fashionText, isolatedCategory, makeGarment, mentionsBrand } from "@/lib/garments";
import { imageRatio } from "@/lib/imageSize";
import { boardRssUrl, garmentFromPin, pinDrafts } from "@/lib/pinterest";
import { searchImages } from "@/lib/webSearch";
import type { Garment } from "@/lib/types";

async function clothesFromFeed(xml: string): Promise<Garment[]> {
  const drafts = pinDrafts(xml).filter((draft) => fashionText(draft.text) && classifyPiece(draft.text));
  const probed = await Promise.all(
    drafts.slice(0, 24).map(async (draft) => {
      const category = isolatedCategory(draft.text, draft.src, await imageRatio(draft.src), true);
      return category ? garmentFromPin(draft, category) : null;
    }),
  );
  return probed.filter((item): item is Garment => Boolean(item)).slice(0, 30);
}

async function readBoard(rssUrl: string): Promise<string> {
  const response = await fetch(rssUrl, {
    signal: AbortSignal.timeout(12000),
    redirect: "follow",
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml, */*",
      "User-Agent": "Lookbook/1.0 (public board import)",
    },
  });
  const finalHost = new URL(response.url).hostname.toLowerCase();
  if (!(finalHost === "pinterest.com" || finalHost.endsWith(".pinterest.com") || finalHost.endsWith("pinimg.com"))) {
    throw new Error("That board link left Pinterest.");
  }
  if (!response.ok) throw new Error("That public board did not return a feed.");
  const xml = await response.text();
  if (xml.length > 1_500_000) throw new Error("That board feed is too large to import.");
  return xml;
}

function split(items: Garment[]) {
  return {
    items,
    tops: items.filter((item) => item.category === "top"),
    bottoms: items.filter((item) => item.category === "bottom"),
    shoes: items.filter((item) => item.category === "shoes"),
    bags: items.filter((item) => item.category === "bag"),
  };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("url")?.trim() ?? "";
  if (!raw) {
    const page = Math.max(0, Math.min(8, Number(params.get("page")) || 0));
    const brand = params.get("brand")?.trim() ?? "";
    const jobs = feedJobs("CLOTHING", page, brand);
    try {
      const batches = await Promise.all(jobs.map(async (job) => ({ job, found: await searchImages(job.query, page) })));
      const items = (
        await Promise.all(
          batches.flatMap(({ job, found }) =>
            found.hits.map(async (hit) => {
              const house = mentionsBrand(hit.title);
              const ratio = hit.ratio ?? (await imageRatio(hit.image));
              const category = isolatedCategory(hit.title, hit.image, ratio, Boolean(hit.pin));
              if (!house || !category || category !== job.category) return null;
              return makeGarment({
                src: hit.image,
                name: hit.title,
                category,
                designer: house,
                prefix: "web",
              });
            }),
          ),
        )
      ).filter((item): item is Garment => Boolean(item));
      const seen = new Set<string>();
      const unique = items.filter((item) => {
        if (seen.has(item.src)) return false;
        seen.add(item.src);
        return true;
      });
      if (!unique.length) {
        return NextResponse.json({ items: [], error: "No isolated clothes, shoes, or bags came back for that brand." }, { status: 404 });
      }
      return NextResponse.json({ ...split(unique), source: "product", queries: jobs.map((job) => job.query) });
    } catch {
      return NextResponse.json({ items: [], error: "The product search did not answer." }, { status: 502 });
    }
  }

  let rssUrl = "";
  try {
    rssUrl = boardRssUrl(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Paste a public Pinterest board.";
    return NextResponse.json({ items: [], error: message }, { status: 400 });
  }

  try {
    let xml = await readBoard(rssUrl);
    let items = await clothesFromFeed(xml);
    if (!items.length) {
      const alternate = rssUrl.replace(/\.rss$/, "/.rss");
      xml = await readBoard(alternate);
      items = await clothesFromFeed(xml);
    }
    if (!items.length) {
      return NextResponse.json(
        { items: [], error: "That board has no isolated clothes, shoes, or bags in its public feed." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ...split(items), source: "pinterest" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The board feed did not load.";
    return NextResponse.json({ items: [], error: message }, { status: 502 });
  }
}
