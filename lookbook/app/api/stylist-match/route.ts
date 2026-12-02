import { NextResponse } from "next/server";
import { normalizeVerdict, STYLIST_PROMPT, titleVerdict } from "@/lib/redCarpet";
import type { StylistMatch } from "@/lib/types";

type Piece = { name?: string; src?: string };

const MAX_BYTES = 3_000_000;

function piece(value: unknown): { name: string; src: string } | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Piece;
  const name = typeof item.name === "string" ? item.name.replace(/\s+/g, " ").trim().slice(0, 140) : "";
  const src = typeof item.src === "string" ? item.src.trim() : "";
  if (!name || !src || src.length > 6_000_000) return null;
  return { name, src };
}

async function loadImage(src: string): Promise<{ mime: string; data: string } | null> {
  if (src.startsWith("data:image/")) {
    const match = src.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/);
    if (!match?.[1] || !match[2]) return null;
    const data = match[2].replace(/\s/g, "");
    if (data.length > MAX_BYTES * 1.4) return null;
    return { mime: match[1], data };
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
  return { mime, data: bytes.toString("base64") };
}

function readJson(text: string): Partial<StylistMatch> {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The stylist reply had no verdict.");
  return JSON.parse(raw.slice(start, end + 1)) as Partial<StylistMatch>;
}

async function askOpenAI(top: { mime: string; data: string }, bottom: { mime: string; data: string }, topName: string, bottomName: string) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      model: "gpt-4o",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: STYLIST_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: `TOP: ${topName}\nBOTTOM: ${bottomName}\nThe first photograph is the top. The second photograph is the bottom.` },
            { type: "image_url", image_url: { url: `data:${top.mime};base64,${top.data}` } },
            { type: "image_url", image_url: { url: `data:${bottom.mime};base64,${bottom.data}` } },
          ],
        },
      ],
    }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content;
  if (!text) return null;
  return normalizeVerdict(readJson(text), "openai");
}

async function askGemini(top: { mime: string; data: string }, bottom: { mime: string; data: string }, topName: string, bottomName: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: STYLIST_PROMPT }] },
        generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        contents: [
          {
            role: "user",
            parts: [
              { text: `TOP: ${topName}\nBOTTOM: ${bottomName}\nThe first photograph is the top. The second photograph is the bottom.` },
              { inline_data: { mime_type: top.mime, data: top.data } },
              { inline_data: { mime_type: bottom.mime, data: bottom.data } },
            ],
          },
        ],
      }),
    },
  );
  if (!response.ok) return null;
  const data = (await response.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n");
  if (!text) return null;
  return normalizeVerdict(readJson(text), "gemini");
}

export async function POST(request: Request) {
  let body: { top?: unknown; bottom?: unknown };
  try {
    body = (await request.json()) as { top?: unknown; bottom?: unknown };
  } catch {
    return NextResponse.json({ error: "Send the top and the bottom." }, { status: 400 });
  }
  const top = piece(body.top);
  const bottom = piece(body.bottom);
  if (!top || !bottom) {
    return NextResponse.json({ error: "Choose a top and a bottom before this look can be judged." }, { status: 400 });
  }

  try {
    const [topImage, bottomImage] = await Promise.all([loadImage(top.src), loadImage(bottom.src)]);
    if (topImage && bottomImage && (process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY)) {
      const verdict = (await askOpenAI(topImage, bottomImage, top.name, bottom.name)) ?? (await askGemini(topImage, bottomImage, top.name, bottom.name));
      if (verdict) return NextResponse.json(verdict);
    }
  } catch {
    // The title desk still has to answer.
  }

  const verdict = titleVerdict(top.name, bottom.name);
  if (!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) {
    verdict.stylingTip = `${verdict.stylingTip} Add OPENAI_API_KEY or GEMINI_API_KEY so the desk can see the photographs.`;
  } else {
    verdict.stylingTip = `${verdict.stylingTip} The photographs did not reach the vision desk, so this note is from the titles.`;
  }
  return NextResponse.json(verdict);
}
