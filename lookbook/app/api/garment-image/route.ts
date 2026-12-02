import { NextResponse } from "next/server";

const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

function imageType(bytes: Uint8Array, header: string): string | null {
  if (header.startsWith("image/")) return header.split(";")[0] || "image/jpeg";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (bytes.length > 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
  return null;
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url")?.trim() ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return NextResponse.json({ error: "That image link is not usable." }, { status: 400 });
  }
  if (target.protocol !== "https:") {
    return NextResponse.json({ error: "The image link has to start with https." }, { status: 400 });
  }
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(target.hostname) || target.hostname.endsWith(".local")) {
    return NextResponse.json({ error: "That image host is not allowed." }, { status: 400 });
  }

  try {
    const response = await fetch(target, {
      signal: AbortSignal.timeout(12000),
      headers: {
        "User-Agent": BROWSER,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        Referer: `${target.origin}/`,
      },
      redirect: "follow",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "The product photo did not load." }, { status: 502 });
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > 8_000_000) {
      return NextResponse.json({ error: "That photo is too large to place." }, { status: 413 });
    }
    const type = imageType(bytes, response.headers.get("content-type") || "");
    if (!type) {
      return NextResponse.json({ error: "That link is not an image." }, { status: 415 });
    }
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "The product photo timed out." }, { status: 502 });
  }
}
