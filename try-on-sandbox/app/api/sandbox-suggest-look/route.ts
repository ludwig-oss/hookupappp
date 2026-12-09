import { fal } from "@fal-ai/client";
import { NextResponse } from "next/server";
import {
  LOOK_TITLES,
  LOOK_VARIANTS,
  VISION_PROMPT,
  buildSuggestPrompt,
  fallbackAnalysis,
  lookTag,
  normalizeAnalysis,
  reasonsFor,
  selectionFor,
  type LookAnalysis,
  type LookVariant,
} from "@/lib/look-suggestions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Body = {
  imageDataUrl?: string;
  variant?: LookVariant;
  analysis?: LookAnalysis;
};

function readOutput(value: unknown) {
  if (!value || typeof value !== "object") return "";
  const output = (value as { output?: unknown }).output;
  return typeof output === "string" ? output : "";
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

  const variant: LookVariant = body.variant && LOOK_VARIANTS.includes(body.variant) ? body.variant : "best";
  const key = process.env.FAL_KEY?.trim() ?? "";
  let analysis = body.analysis ? normalizeAnalysis(body.analysis) : null;

  if (!key) {
    analysis = analysis ?? fallbackAnalysis();
    const selection = selectionFor(variant, analysis);
    const prompt = buildSuggestPrompt(selection);
    return NextResponse.json({
      mode: "mock",
      imageUrl: null,
      variant,
      title: LOOK_TITLES[variant],
      tag: lookTag(selection),
      reasons: reasonsFor(variant, selection, analysis),
      selection,
      analysis,
      prompt,
      message: "FAL_KEY is empty. The suggestion is ready, and the photo stays unchanged until a key is added in try-on-sandbox/.env.local.",
    });
  }

  try {
    fal.config({ credentials: key });
    if (!analysis || variant === "best") {
      const vision = await fal.subscribe("fal-ai/llava-next", {
        input: {
          image_url: imageDataUrl,
          prompt: VISION_PROMPT,
          max_tokens: 420,
          temperature: 0.2,
        },
      });
      const text = readOutput(vision.data);
      const match = text.match(/\{[\s\S]*\}/);
      let parsed: unknown = null;
      if (match) {
        try {
          parsed = JSON.parse(match[0]) as unknown;
        } catch {
          parsed = null;
        }
      }
      analysis = parsed ? normalizeAnalysis(parsed) : fallbackAnalysis();
    }

    const selection = selectionFor(variant, analysis);
    const prompt = buildSuggestPrompt(selection);
    const result = await fal.subscribe("fal-ai/flux-pro/kontext", {
      input: {
        prompt,
        image_url: imageDataUrl,
      },
    });
    const imageUrl = result.data?.images?.[0]?.url ?? null;
    if (!imageUrl) {
      return NextResponse.json({ error: "Fal returned no image.", mode: "live", prompt, analysis, selection }, { status: 502 });
    }
    return NextResponse.json({
      mode: "live",
      imageUrl,
      variant,
      title: LOOK_TITLES[variant],
      tag: lookTag(selection),
      reasons: reasonsFor(variant, selection, analysis),
      selection,
      analysis,
      prompt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Suggestion failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
