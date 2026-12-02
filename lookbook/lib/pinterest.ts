import { balanceCategories, guessCategory, makeGarment } from "@/lib/garments";
import type { Garment } from "@/lib/types";

const BOARD = /^[\w.-]+$/;

export function boardRssUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Paste a full Pinterest board link.");
  }
  if (url.protocol !== "https:") throw new Error("The board link has to start with https.");
  const host = url.hostname.toLowerCase();
  if (!(host === "pinterest.com" || host.endsWith(".pinterest.com"))) {
    throw new Error("Paste a public pinterest.com board.");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "pin" || parts.length < 2) {
    throw new Error("Paste a board, like pinterest.com/name/board.");
  }
  const user = parts[0] ?? "";
  const board = (parts[1] ?? "").replace(/\.rss$/i, "");
  if (!BOARD.test(user) || !BOARD.test(board)) throw new Error("That board link is not usable.");
  return `https://www.pinterest.com/${user}/${board}.rss`;
}

export function highResPin(raw: string): string {
  try {
    const url = new URL(raw);
    if (url.hostname !== "i.pinimg.com") return "";
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    const match = url.pathname.match(/\/(?:originals|\d+x)\/(.+\.(?:jpe?g|png|webp))/i);
    if (!match?.[1]) return "";
    return `https://i.pinimg.com/736x/${match[1]}`;
  } catch {
    return "";
  }
}

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function textOf(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return decode(match?.[1] ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function pinsFromRss(xml: string): Garment[] {
  const items: Garment[] = [];
  const seen = new Set<string>();
  const blocks = xml.split(/<item\b/i).slice(1);
  blocks.forEach((block, index) => {
    const title = textOf(block, "title") || "Pinned look";
    const description = textOf(block, "description");
    const urls = [...decode(block).matchAll(/https?:\/\/i\.pinimg\.com\/[^"'<\s&]+/gi)]
      .map((match) => highResPin(match[0]))
      .filter(Boolean);
    const src = urls[0];
    if (!src || seen.has(src)) return;
    seen.add(src);
    items.push(
      makeGarment({
        src,
        name: title.slice(0, 80),
        category: guessCategory(`${title} ${description}`, index),
        designer: "Pinterest",
        prefix: "pin",
      }),
    );
  });
  return balanceCategories(items).slice(0, 30);
}
