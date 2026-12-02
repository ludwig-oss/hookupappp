import { readFileSync } from "fs";
import { join } from "path";

const NAMES = ["OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "ANTHROPIC_API_KEY"] as const;

export type VisionProvider = "openai" | "gemini" | "anthropic";

function fromFiles(): Record<string, string> {
  const found: Record<string, string> = {};
  const paths = [join(process.cwd(), ".env.local"), join(process.cwd(), "..", ".env.local")];
  for (const path of paths) {
    let text = "";
    try {
      text = readFileSync(path, "utf8");
    } catch {
      continue;
    }
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (!match) continue;
      const name = match[1] ?? "";
      if (!NAMES.includes(name as (typeof NAMES)[number]) || found[name]) continue;
      let value = match[2] ?? "";
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (value.trim()) found[name] = value.trim();
    }
  }
  return found;
}

export function envValue(name: (typeof NAMES)[number]): string {
  const live = process.env[name]?.trim();
  if (live) return live;
  return fromFiles()[name] ?? "";
}

export function visionProvider(): VisionProvider | null {
  if (envValue("OPENAI_API_KEY")) return "openai";
  if (envValue("GEMINI_API_KEY") || envValue("GOOGLE_API_KEY")) return "gemini";
  if (envValue("ANTHROPIC_API_KEY")) return "anthropic";
  return null;
}

export function visionProviders(): VisionProvider[] {
  const list: VisionProvider[] = [];
  if (envValue("OPENAI_API_KEY")) list.push("openai");
  if (envValue("GEMINI_API_KEY") || envValue("GOOGLE_API_KEY")) list.push("gemini");
  if (envValue("ANTHROPIC_API_KEY")) list.push("anthropic");
  return list;
}
