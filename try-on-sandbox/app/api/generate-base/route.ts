import { fal } from "@fal-ai/client";
import { NextResponse } from "next/server";
import { clamp, type FaceFeatures } from "@/lib/features";
import { buildStudioPrompt } from "@/lib/studio-prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Body = {
  imageDataUrl?: string;
  eyebrows?: number;
  nose?: number;
  chin?: number;
  neck?: number;
};

function featuresFrom(body: Body): FaceFeatures {
  return {
    eyebrows: clamp(Number(body.eyebrows) || 0, -40, 40),
    nose: clamp(Number(body.nose) || 0, -40, 40),
    chin: clamp(Number(body.chin) || 0, -40, 40),
    neck: clamp(Number(body.neck) || 0, -40, 40),
  };
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const imageDataUrl = body.imageDataUrl ?? "";
  if (!imageDataUrl.startsWith("data:image/")) {
    return NextResponse.json({ error: "Upload a photo first." }, { status: 400 });
  }
  if (imageDataUrl.length > 6_000_000) {
    return NextResponse.json({ error: "That photo is too large. Try a smaller image." }, { status: 413 });
  }

  const features = featuresFrom(body);
  const prompt = buildStudioPrompt(features);
  const key = process.env.FAL_KEY?.trim() ?? "";

  if (!key) {
    return NextResponse.json({
      mode: "mock",
      imageUrl: null,
      prompt,
      features,
      message: "FAL_KEY is empty. Showing your photo locally. Add a key in try-on-sandbox/.env.local to generate a studio base.",
    });
  }

  try {
    fal.config({ credentials: key });
    const result = await fal.subscribe("fal-ai/flux-pro/kontext", {
      input: {
        prompt,
        image_url: imageDataUrl,
      },
    });
    const imageUrl = result.data?.images?.[0]?.url;
    if (!imageUrl) {
      return NextResponse.json(
        { error: "Fal returned no image.", mode: "live", prompt },
        { status: 502 },
      );
    }
    return NextResponse.json({ mode: "live", imageUrl, prompt, features });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fal request failed.";
    return NextResponse.json({ error: message, mode: "live", prompt }, { status: 502 });
  }
}
