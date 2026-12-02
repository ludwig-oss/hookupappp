import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

type Ledger = { looks: Record<string, string> };

function filePath(): string {
  return join(process.cwd(), "data", "used-looks.json");
}

function read(): Ledger {
  try {
    const parsed = JSON.parse(readFileSync(filePath(), "utf8")) as Ledger;
    if (parsed && typeof parsed.looks === "object") return parsed;
  } catch {
    // A new desk starts with an empty book.
  }
  return { looks: {} };
}

function write(ledger: Ledger) {
  const path = filePath();
  mkdirSync(join(process.cwd(), "data"), { recursive: true });
  writeFileSync(path, JSON.stringify(ledger));
}

export function takenLooks(): Record<string, string> {
  return read().looks;
}

export function claimLook(persona: string, key: string): boolean {
  const id = persona.trim().slice(0, 80);
  const look = key.trim().slice(0, 80);
  if (!id || !look) return false;
  const ledger = read();
  const owner = ledger.looks[look];
  if (owner && owner !== id) return false;
  ledger.looks[look] = id;
  write(ledger);
  return true;
}
