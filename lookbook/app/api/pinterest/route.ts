import { NextResponse } from "next/server";
import { boardRssUrl, pinsFromRss } from "@/lib/pinterest";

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

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url")?.trim() ?? "";
  let rssUrl = "";
  try {
    rssUrl = boardRssUrl(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Paste a public Pinterest board.";
    return NextResponse.json({ items: [], error: message }, { status: 400 });
  }

  try {
    let xml = await readBoard(rssUrl);
    let items = pinsFromRss(xml);
    if (!items.length) {
      const alternate = rssUrl.replace(/\.rss$/, "/.rss");
      xml = await readBoard(alternate);
      items = pinsFromRss(xml);
    }
    if (!items.length) {
      return NextResponse.json(
        { items: [], error: "That board has no public pin images in its feed." },
        { status: 404 },
      );
    }
    const tops = items.filter((item) => item.category === "top");
    const bottoms = items.filter((item) => item.category === "bottom");
    return NextResponse.json({ items, tops, bottoms, source: "pinterest" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The board feed did not load.";
    return NextResponse.json({ items: [], error: message }, { status: 502 });
  }
}
