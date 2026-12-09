import type { OutfitId } from "@/lib/features";

export const MODEL_SRC = "/try-on-sandbox/assets/model-base.jpg";

export const MODEL_FALLBACK =
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80";

export const CLOTHING_SRC: Record<OutfitId, string> = {
  dress: "/try-on-sandbox/assets/dress-olive.png",
  jeans: "/try-on-sandbox/assets/jeans.png",
  top: "/try-on-sandbox/assets/top-white.png",
};

export const CLOTHING_FALLBACK: Record<OutfitId, string> = {
  dress: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80",
  jeans: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=80",
  top: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=80",
};
