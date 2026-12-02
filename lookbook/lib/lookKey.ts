export function personaShift(persona: string): number {
  let hash = 0;
  for (const char of persona) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return hash % 19;
}

export function lookKey(top: string, bottom: string, shoe = "", bag = ""): string {
  const raw = [top, bottom, shoe, bag].join("|");
  let hash = 0;
  for (const char of raw) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return hash.toString(36);
}
