import type { FaceFeatures } from "@/lib/features";

function describe(value: number, negative: string, positive: string, neutral: string) {
  if (value >= 12) return positive;
  if (value <= -12) return negative;
  return neutral;
}

export function buildStudioPrompt(features: FaceFeatures) {
  const eyebrows = describe(
    features.eyebrows,
    "softer, lower, thinner eyebrows",
    "slightly higher, fuller, more defined eyebrows",
    "the person's natural eyebrows",
  );
  const nose = describe(
    features.nose,
    "a slightly narrower nose",
    "a slightly wider nose",
    "the person's natural nose width",
  );
  const chin = describe(
    features.chin,
    "a slightly shorter, softer chin",
    "a slightly longer chin",
    "the person's natural chin",
  );
  const neck = describe(
    features.neck,
    "a slightly shorter neck",
    "a slightly longer neck",
    "the person's natural neck length",
  );

  return [
    "Edit this photo into a clean front-facing studio base image of the same person.",
    "Preserve their exact identity: face shape, eyes, skin tone, age, and recognizable features.",
    "If the source is full body, keep the full body standing straight with arms relaxed. If it is a portrait, keep a waist-up framing. They look at the camera.",
    "Replace the background with a solid slate-blue studio backdrop, exact color #B5CAD1.",
    "Dress them in neutral white base wear only: a plain white fitted tank and plain white shorts. No logos, patterns, jewelry, or extra accessories.",
    "Even soft studio lighting, sharp focus, photorealistic.",
    `Feature refinements while keeping identity: ${eyebrows}; ${nose}; ${chin}; ${neck}.`,
    "Do not change who the person is. No text, no watermark, no extra people.",
  ].join(" ");
}
