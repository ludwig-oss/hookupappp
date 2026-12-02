import { NextResponse } from "next/server";
import { envText, envValue, visionProviders, type VisionProvider } from "@/lib/envKeys";
import { editorialLook, LOCAL_BADGE } from "@/lib/localStylist";
import { normalizeVerdict, STYLIST_PROMPT } from "@/lib/redCarpet";
import type { StylistMatch } from "@/lib/types";

type Piece = { name?: string; src?: string; designer?: string };
type Loaded = { mime: string; data: string };
type Slot = { label: string; name: string; designer?: string; image: Loaded | null };

const MAX_BYTES = 3_000_000;

function piece(value: unknown): { name: string; src: string; designer?: string } | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Piece;
  const name = typeof item.name === "string" ? item.name.replace(/\s+/g, " ").trim().slice(0, 140) : "";
  const src = typeof item.src === "string" ? item.src.trim() : "";
  const designer = typeof item.designer === "string" ? item.designer.trim().slice(0, 80) : "";
  if (!name || !src || src.length > 6_000_000) return null;
  return { name, src, designer: designer || undefined };
}

async function loadImage(src: string): Promise<Loaded | null> {
  if (src.startsWith("data:image/")) {
    const match = src.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/);
    if (!match?.[1] || !match[2]) return null;
    const data = match[2].replace(/\s/g, "");
    if (data.length > MAX_BYTES * 1.4) return null;
    return { mime: match[1] === "image/jpg" ? "image/jpeg" : match[1], data };
  }
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(url.hostname) || url.hostname.endsWith(".local")) return null;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    redirect: "follow",
    headers: { "User-Agent": "Lookbook/1.0", Accept: "image/avif,image/webp,image/*,*/*" },
  });
  if (!response.ok) return null;
  const mime = (response.headers.get("content-type") || "image/jpeg").split(";")[0]?.trim() || "image/jpeg";
  if (!mime.startsWith("image/")) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) return null;
  return { mime: mime === "image/jpg" ? "image/jpeg" : mime, data: bytes.toString("base64") };
}

function readJson(text: string): Partial<StylistMatch> & { outfitPercent?: unknown; shoesPercent?: unknown } {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The stylist reply had no verdict.");
  return JSON.parse(raw.slice(start, end + 1)) as Partial<StylistMatch>;
}

function brief(slots: Slot[]): string {
  return slots
    .map((slot, index) => {
      const photo = slot.image ? `Photograph ${index + 1} is the ${slot.label}.` : `The ${slot.label} has no photograph.`;
      return `${slot.label}: ${slot.name}${slot.designer ? ` (${slot.designer})` : ""}. ${photo}`;
    })
    .join("\n");
}

function seen(slots: Slot[]): Loaded[] {
  return slots.flatMap((slot) => (slot.image ? [slot.image] : []));
}

async function askOpenAI(slots: Slot[], shoesPresent: boolean): Promise<StylistMatch | null> {
  const key = envValue("OPENAI_API_KEY");
  if (!key) return null;
  const images = seen(slots);
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(40000),
    body: JSON.stringify({
      model: "gpt-4o",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: STYLIST_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: brief(slots) },
            ...images.map((image) => ({ type: "image_url", image_url: { url: `data:${image.mime};base64,${image.data}` } })),
          ],
        },
      ],
    }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content;
  if (!text) return null;
  return normalizeVerdict(readJson(text), "openai", shoesPresent);
}

async function askGemini(slots: Slot[], shoesPresent: boolean): Promise<StylistMatch | null> {
  const key = envValue("GEMINI_API_KEY") || envValue("GOOGLE_API_KEY");
  if (!key) return null;
  const preferred = envText("GEMINI_MODEL") || "gemini-2.5-flash";
  const models = [...new Set([preferred, "gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"])];
  for (const model of models) {
    const verdict = await askGeminiModel(model, key, slots, shoesPresent);
    if (verdict) return verdict;
  }
  return null;
}

async function askGeminiModel(model: string, key: string, slots: Slot[], shoesPresent: boolean): Promise<StylistMatch | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(40000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: STYLIST_PROMPT }] },
        generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        contents: [
          {
            role: "user",
            parts: [
              { text: brief(slots) },
              ...seen(slots).map((image) => ({ inlineData: { mimeType: image.mime, data: image.data } })),
            ],
          },
        ],
      }),
    },
  );
  if (response.status === 404 || response.status === 503) return null;
  if (!response.ok) return null;
  const data = (await response.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n");
  if (!text) return null;
  return normalizeVerdict(readJson(text), "gemini", shoesPresent);
}

async function askAnthropic(slots: Slot[], shoesPresent: boolean): Promise<StylistMatch | null> {
  const key = envValue("ANTHROPIC_API_KEY");
  if (!key) return null;
  const images = seen(slots).filter((image) => ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(image.mime));
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    signal: AbortSignal.timeout(40000),
    body: JSON.stringify({
      model: "claude-sonnet-4-5",
      max_tokens: 900,
      system: STYLIST_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            ...images.map((image) => ({
              type: "image",
              source: { type: "base64", media_type: image.mime, data: image.data },
            })),
            { type: "text", text: brief(slots) },
          ],
        },
      ],
    }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { content?: Array<{ type?: string; text?: string }> };
  const text = data.content?.map((part) => part.text || "").join("\n");
  if (!text) return null;
  return normalizeVerdict(readJson(text), "anthropic", shoesPresent);
}

const ASK: Record<VisionProvider, (slots: Slot[], shoesPresent: boolean) => Promise<StylistMatch | null>> = {
  openai: askOpenAI,
  gemini: askGemini,
  anthropic: askAnthropic,
};

function localVerdict(top: { name: string; designer?: string }, bottom: { name: string; designer?: string }, shoe: { name: string; designer?: string } | null, bag: { name: string; designer?: string } | null, photosMissing: boolean): StylistMatch {
  const verdict = editorialLook(top, bottom, shoe ?? undefined, bag ?? undefined);
  verdict.badge = LOCAL_BADGE;
  if (photosMissing && visionProviders().length) {
    verdict.stylingTip = `${verdict.stylingTip} The photographs did not reach the vision desk, so this note is from the local stylist.`;
  }
  return verdict;
}

export async function GET() {
  const provider = visionProviders()[0] ?? null;
  if (!provider) return NextResponse.json({ engine: "local", badge: LOCAL_BADGE });
  return NextResponse.json({ engine: provider });
}

export async function POST(request: Request) {
  let body: { top?: unknown; bottom?: unknown; shoe?: unknown; bag?: unknown };
  try {
    body = (await request.json()) as { top?: unknown; bottom?: unknown; shoe?: unknown; bag?: unknown };
  } catch {
    return NextResponse.json({ error: "Send the top and the bottom." }, { status: 400 });
  }
  const top = piece(body.top);
  const bottom = piece(body.bottom);
  const shoe = piece(body.shoe);
  const bag = piece(body.bag);
  if (!top || !bottom) {
    return NextResponse.json({ error: "Choose a top and a bottom before this look can be judged." }, { status: 400 });
  }

  const providers = visionProviders();
  try {
    if (providers.length) {
      const [topImage, bottomImage, shoeImage, bagImage] = await Promise.all([
        loadImage(top.src),
        loadImage(bottom.src),
        shoe ? loadImage(shoe.src) : Promise.resolve(null),
        bag ? loadImage(bag.src) : Promise.resolve(null),
      ]);
      if (topImage && bottomImage) {
        const slots: Slot[] = [
          { label: "TOP", name: top.name, designer: top.designer, image: topImage },
          { label: "BOTTOM", name: bottom.name, designer: bottom.designer, image: bottomImage },
          { label: "SHOES", name: shoe?.name ?? "No shoes selected", designer: shoe?.designer, image: shoeImage },
          { label: "BAG", name: bag?.name ?? "No bag selected", designer: bag?.designer, image: bagImage },
        ];
        for (const provider of providers) {
          try {
            const verdict = await ASK[provider](slots, Boolean(shoe));
            if (verdict) return NextResponse.json(verdict);
          } catch {
            // The next saved key, then the local desk, still answers.
          }
        }
      }
    }
  } catch {
    // The local desk still answers.
  }

  return NextResponse.json(localVerdict(top, bottom, shoe, bag, providers.length > 0));
}
