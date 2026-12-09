import { fal } from "@fal-ai/client";
import { NextResponse } from "next/server";
import { buildCategoryPrompt, buildFacePrompt, isOriginalFace, type FaceFeature, type FaceSelection } from "@/lib/face-styles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FEATURES = new Set<FaceFeature>(["hair", "beard", "eyebrows", "eyes", "nose", "chin", "retouch"]);

type Body = {
  imageDataUrl?: string;
  imageUrl?: string;
  category?: FaceFeature;
  style?: string;
  selection?: Partial<FaceSelection>;
};

function imageFrom(body: Body) {
  const image = body.imageUrl || body.imageDataUrl || "";
  if (image.startsWith("data:image/") || image.startsWith("http://") || image.startsWith("https://")) return image;
  return "";
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Upload a photo first. The request was not valid JSON." }, { status: 400 });
  }

  const image = imageFrom(body);
  if (!image) {
    return NextResponse.json({ error: "Upload a photo first." }, { status: 400 });
  }
  if (image.startsWith("data:image/") && image.length > 6_000_000) {
    return NextResponse.json({ error: "That photo is too large. Try a smaller image." }, { status: 413 });
  }

  const category = body.category && FEATURES.has(body.category) ? body.category : null;
  const style = body.style ?? "";
  let prompt: string | null = null;
  if (category && style) {
    if (style === "original") {
      return NextResponse.json({ mode: "original", imageUrl: null, category, style, prompt: "Original photo. No morph was requested." });
    }
    prompt = buildCategoryPrompt(category, style);
    if (!prompt) {
      return NextResponse.json({ error: `Unknown ${category} style "${style}".` }, { status: 400 });
    }
  } else if (body.selection) {
    const selection = {
      hair: body.selection.hair ?? "original",
      beard: body.selection.beard ?? "original",
      eyebrows: body.selection.eyebrows ?? "original",
      eyes: body.selection.eyes ?? "original",
      nose: body.selection.nose ?? "original",
      chin: body.selection.chin ?? "original",
      retouch: body.selection.retouch ?? "original",
    } as FaceSelection;
    if (isOriginalFace(selection)) {
      return NextResponse.json({ mode: "original", imageUrl: null, prompt: buildFacePrompt(selection) });
    }
    prompt = buildFacePrompt(selection);
  } else {
    return NextResponse.json({ error: "Choose a face style first." }, { status: 400 });
  }

  const key = process.env.FAL_KEY?.trim() ?? "";
  if (!key) {
    return NextResponse.json({
      mode: "mock",
      imageUrl: null,
      prompt,
      category,
      style,
      error: "FAL_KEY is missing. Add it in try-on-sandbox/.env.local, then try this style again.",
    });
  }

  try {
    fal.config({ credentials: key });
    const result = await fal.subscribe("fal-ai/flux-pro/kontext", {
      input: {
        prompt,
        image_url: image,
      },
    });
    const imageUrl = result.data?.images?.[0]?.url;
    if (!imageUrl) {
      return NextResponse.json({ error: "Fal returned no image for this style.", mode: "live", prompt }, { status: 502 });
    }
    return NextResponse.json({ mode: "live", imageUrl, prompt, category, style });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fal request failed.";
    return NextResponse.json({ error: message, mode: "live", prompt }, { status: 502 });
  }
}
