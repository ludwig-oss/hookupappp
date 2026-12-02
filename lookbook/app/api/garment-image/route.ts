import { NextResponse } from "next/server";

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
      headers: { "User-Agent": "Lookbook/1.0", Accept: "image/avif,image/webp,image/*,*/*" },
      redirect: "follow",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "The product photo did not load." }, { status: 502 });
    }
    const type = response.headers.get("content-type") || "image/jpeg";
    if (!type.startsWith("image/")) {
      return NextResponse.json({ error: "That link is not an image." }, { status: 415 });
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 8_000_000) {
      return NextResponse.json({ error: "That photo is too large to place." }, { status: 413 });
    }
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "The product photo timed out." }, { status: 502 });
  }
}
