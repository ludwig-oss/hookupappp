import { fal } from "@fal-ai/client";
import { NextResponse } from "next/server";
import {
  buildFacePrompt,
  isOriginalFace,
  type BeardId,
  type BrowId,
  type ChinId,
  type FaceSelection,
  type HairId,
  type NeckId,
  type NoseId,
} from "@/lib/face-styles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Body = {
  imageDataUrl?: string;
  selection?: Partial<FaceSelection>;
};

function selectionFrom(value: Partial<FaceSelection> | undefined): FaceSelection {
  return {
    hair: value?.hair ?? "original",
    beard: value?.beard ?? "original",
    eyebrows: value?.eyebrows ?? "original",
    nose: value?.nose ?? "original",
    chin: value?.chin ?? "original",
    neck: value?.neck ?? "original",
  };
}

const HAIR = new Set<HairId>(["original", "buzz-cut", "textured-fringe", "slicked-back", "curly-medium", "long-layers", "bob-cut", "high-ponytail"]);
const BEARDS = new Set<BeardId>(["original", "clean-shaven", "heavy-stubble", "full-beard", "goatee", "mustache", "boxed-beard"]);
const BROWS = new Set<BrowId>(["original", "thick-straight", "high-arched", "thin-90s", "soft-feathered", "bleached"]);
const NOSES = new Set<NoseId>(["original", "slimmer-bridge", "lifted-tip", "softer-contour"]);
const CHINS = new Set<ChinId>(["original", "sharper-vline", "stronger-jaw", "softer-rounded"]);
const NECKS = new Set<NeckId>(["original", "elongated", "slimmer"]);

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

  const selection = selectionFrom(body.selection);
  if (!HAIR.has(selection.hair) || !BEARDS.has(selection.beard) || !BROWS.has(selection.eyebrows) || !NOSES.has(selection.nose) || !CHINS.has(selection.chin) || !NECKS.has(selection.neck)) {
    return NextResponse.json({ error: "Unknown face style." }, { status: 400 });
  }
  if (isOriginalFace(selection)) {
    return NextResponse.json({ mode: "original", imageUrl: null, prompt: buildFacePrompt(selection) });
  }

  const prompt = buildFacePrompt(selection);
  const key = process.env.FAL_KEY?.trim() ?? "";
  if (!key) {
    return NextResponse.json({
      mode: "mock",
      imageUrl: null,
      prompt,
      message: "FAL_KEY is empty. The look stays on your photo. Add a key in try-on-sandbox/.env.local to morph the face.",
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
      return NextResponse.json({ error: "Fal returned no image.", mode: "live", prompt }, { status: 502 });
    }
    return NextResponse.json({ mode: "live", imageUrl, prompt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fal request failed.";
    return NextResponse.json({ error: message, mode: "live", prompt }, { status: 502 });
  }
}
