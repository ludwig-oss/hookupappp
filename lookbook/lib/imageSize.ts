export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let index = 2;
    while (index < bytes.length - 8) {
      if (bytes[index] !== 0xff) {
        index += 1;
        continue;
      }
      const marker = bytes[index + 1] ?? 0;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { height: view.getUint16(index + 5), width: view.getUint16(index + 7) };
      }
      const length = view.getUint16(index + 2);
      if (!length) break;
      index += 2 + length;
    }
  }
  const head = new TextDecoder().decode(bytes.slice(0, 16));
  if (head.startsWith("RIFF") && bytes.length >= 30 && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP") {
    const format = new TextDecoder().decode(bytes.slice(12, 16));
    if (format === "VP8X") {
      const width = 1 + (bytes[24] ?? 0) + ((bytes[25] ?? 0) << 8) + ((bytes[26] ?? 0) << 16);
      const height = 1 + (bytes[27] ?? 0) + ((bytes[28] ?? 0) << 8) + ((bytes[29] ?? 0) << 16);
      return { width, height };
    }
  }
  return null;
}

export async function imageRatio(url: string): Promise<number | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { Range: "bytes=0-131071", "User-Agent": "Lookbook/1.0" },
    });
    if (!response.ok && response.status !== 206) return null;
    const size = imageSize(new Uint8Array(await response.arrayBuffer()));
    if (!size?.width || !size.height) return null;
    return size.width / size.height;
  } catch {
    return null;
  }
}
