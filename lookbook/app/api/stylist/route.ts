import { NextResponse } from "next/server";
import { styleOutfit } from "@/lib/stylist";
import type { Category, Garment, StylistResult, Volume } from "@/lib/types";

const CATEGORIES = new Set<Category>(["top", "bottom", "shoes", "bag", "accessory"]);
const VOLUMES = new Set<Volume>(["slim", "balanced", "volume"]);

function asGarment(value: unknown): Garment | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<Garment>;
  if (typeof item.id !== "string" || typeof item.name !== "string") return null;
  if (!item.category || !CATEGORIES.has(item.category)) return null;
  return {
    id: item.id.slice(0, 80),
    name: item.name.slice(0, 140),
    category: item.category,
    src: typeof item.src === "string" ? item.src : "",
    designer: typeof item.designer === "string" ? item.designer : "Archive",
    colors: Array.isArray(item.colors) ? item.colors.filter((color) => typeof color === "string").slice(0, 6) : ["black"],
    volume: item.volume && VOLUMES.has(item.volume) ? item.volume : "balanced",
    setId: typeof item.setId === "string" ? item.setId : undefined,
    tryOn: item.tryOn ?? { top: "16%", left: "20%", width: "60%" },
  };
}

function extractJson(text: string): { topId?: string; bottomId?: string; note?: string } {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The stylist reply had no outfit.");
  return JSON.parse(raw.slice(start, end + 1)) as { topId?: string; bottomId?: string; note?: string };
}

async function askOpenAI(items: Garment[]): Promise<StylistResult | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      model,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are an editorial stylist dressing musicians and actors. Pick one top and one bottom from the wardrobe. Prefer one signature piece, balanced volume, and colors that agree. Reply JSON with topId, bottomId, and note. The note is one sentence, no hashtags.",
        },
        {
          role: "user",
          content: JSON.stringify(
            items.map((item) => ({
              id: item.id,
              name: item.name,
              category: item.category,
              colors: item.colors,
              volume: item.volume,
              setId: item.setId ?? null,
            })),
          ),
        },
      ],
    }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content;
  if (!text) return null;
  const parsed = extractJson(text);
  if (!parsed.topId || !parsed.bottomId || !parsed.note) return null;
  return {
    topId: parsed.topId,
    bottomId: parsed.bottomId,
    note: parsed.note.replace(/\s+/g, " ").trim().slice(0, 220),
    source: "openai",
  };
}

async function askGemini(items: Garment[]): Promise<StylistResult | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        generationConfig: { temperature: 0.7, responseMimeType: "application/json" },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are an editorial stylist. From this wardrobe pick one top id and one bottom id. Prefer one signature, balanced volume, and agreeing colors. Return JSON {"topId","bottomId","note"} and keep note to one sentence.\n${JSON.stringify(
                  items.map((item) => ({
                    id: item.id,
                    name: item.name,
                    category: item.category,
                    colors: item.colors,
                    volume: item.volume,
                    setId: item.setId ?? null,
                  })),
                )}`,
              },
            ],
          },
        ],
      }),
    },
  );
  if (!response.ok) return null;
  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n");
  if (!text) return null;
  const parsed = extractJson(text);
  if (!parsed.topId || !parsed.bottomId || !parsed.note) return null;
  return {
    topId: parsed.topId,
    bottomId: parsed.bottomId,
    note: parsed.note.replace(/\s+/g, " ").trim().slice(0, 220),
    source: "gemini",
  };
}

export async function POST(request: Request) {
  let salt = 0;
  let items: Garment[] = [];
  try {
    const body = (await request.json()) as { items?: unknown; salt?: unknown };
    salt = typeof body.salt === "number" ? body.salt : 0;
    items = Array.isArray(body.items) ? body.items.map(asGarment).filter((item): item is Garment => !!item).slice(0, 40) : [];
  } catch {
    items = [];
  }

  const fallback = styleOutfit(items, salt);
  const known = new Set(items.map((item) => item.id));

  try {
    const ai = (await askOpenAI(items)) ?? (await askGemini(items));
    if (ai && known.has(ai.topId) && known.has(ai.bottomId) && ai.note) {
      return NextResponse.json(ai);
    }
  } catch {
    // The color-and-proportion engine still dresses the look.
  }

  return NextResponse.json(fallback satisfies StylistResult);
}
