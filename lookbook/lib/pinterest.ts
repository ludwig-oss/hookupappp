import { classifyPiece, makeGarment } from "@/lib/garments";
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
    const folder = url.pathname.includes("/originals/") ? "originals" : "736x";
    return `https://i.pinimg.com/${folder}/${match[1]}`;
  } catch {
    return "";
  }
}

export function pinFallback(src: string): string | null {
  if (!src.includes("/originals/")) return null;
  return src.replace("/originals/", "/736x/");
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

export type PinDraft = { title: string; text: string; src: string };

export function pinDrafts(xml: string): PinDraft[] {
  const drafts: PinDraft[] = [];
  const seen = new Set<string>();
  const blocks = xml.split(/<item\b/i).slice(1);
  for (const block of blocks) {
    const title = textOf(block, "title") || "Pinned look";
    const description = textOf(block, "description");
    const urls = [...decode(block).matchAll(/https?:\/\/i\.pinimg\.com\/[^"'<\s&]+/gi)]
      .map((match) => highResPin(match[0]))
      .filter(Boolean);
    const src = urls[0];
    if (!src || seen.has(src)) continue;
    seen.add(src);
    drafts.push({ title: title.slice(0, 80), text: `${title} ${description}`, src });
  }
  return drafts.slice(0, 40);
}

export function garmentFromPin(draft: PinDraft, category: Garment["category"]): Garment {
  return makeGarment({
    src: draft.src,
    name: draft.title,
    category,
    designer: "Pinterest",
    prefix: "pin",
  });
}

export function pinsFromRss(xml: string): Garment[] {
  return pinDrafts(xml)
    .map((draft) => {
      const category = classifyPiece(draft.text);
      return category ? garmentFromPin(draft, category) : null;
    })
    .filter((item): item is Garment => Boolean(item))
    .slice(0, 30);
}
