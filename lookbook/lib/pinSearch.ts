import { highResPin } from "@/lib/pinterest";
import type { SearchHit } from "@/lib/types";

const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

type PinImage = { url?: string; width?: number; height?: number };
type Pin = {
  grid_title?: string;
  title?: string;
  description?: string;
  images?: { orig?: PinImage; "736x"?: PinImage };
};

let session: { cookie: string; csrf: string; at: number } | null = null;

function cookieHeader(response: Response): string {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const rows = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
  return rows.map((row) => row.split(";")[0]).filter(Boolean).join("; ");
}

async function pinSession(): Promise<{ cookie: string; csrf: string }> {
  if (session && Date.now() - session.at < 20 * 60 * 1000 && session.csrf) return session;
  const home = await fetch("https://www.pinterest.com/", {
    signal: AbortSignal.timeout(8000),
    headers: { "User-Agent": BROWSER, Accept: "text/html" },
  });
  const cookie = cookieHeader(home);
  const csrf = cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1] ?? "";
  session = { cookie, csrf, at: Date.now() };
  return session;
}

function pinImage(pin: Pin): { url: string; ratio?: number } | null {
  const shot = pin.images?.orig?.url ? pin.images.orig : pin.images?.["736x"];
  const raw = shot?.url || "";
  if (!raw.includes("i.pinimg.com")) return null;
  const url = highResPin(raw) || raw;
  const width = shot?.width;
  const height = shot?.height;
  const ratio = width && height ? width / height : undefined;
  if (ratio != null && ratio > 1.2) return null;
  return { url, ratio };
}

export async function searchPinterest(query: string): Promise<SearchHit[]> {
  const auth = await pinSession();
  if (!auth.csrf) return [];
  const data = JSON.stringify({ options: { query, scope: "pins", page_size: 20 }, context: {} });
  const response = await fetch("https://www.pinterest.com/resource/BaseSearchResource/get/", {
    method: "POST",
    signal: AbortSignal.timeout(12000),
    headers: {
      "User-Agent": BROWSER,
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Requested-With": "XMLHttpRequest",
      "X-CSRFToken": auth.csrf,
      Accept: "application/json",
      Referer: "https://www.pinterest.com/",
      Cookie: auth.cookie,
    },
    body: new URLSearchParams({ source_url: `/search/pins/?q=${encodeURIComponent(query)}`, data }),
  });
  if (!response.ok) return [];
  const payload = (await response.json()) as { resource_response?: { data?: { results?: Pin[] } } };
  const results = payload.resource_response?.data?.results ?? [];
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  for (const pin of results) {
    const image = pinImage(pin);
    if (!image || seen.has(image.url)) continue;
    const title = `${pin.grid_title || pin.title || ""} ${pin.description || ""}`.replace(/\s+/g, " ").trim().slice(0, 140);
    if (title.length < 3) continue;
    seen.add(image.url);
    hits.push({ title, image: image.url, pin: true, ratio: image.ratio });
    if (hits.length >= 8) break;
  }
  return hits;
}
