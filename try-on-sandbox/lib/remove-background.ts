const TOLERANCE = 35;

function isLight(red: number, green: number, blue: number) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue >= 175;
}

function matches(data: Uint8ClampedArray, index: number, red: number, green: number, blue: number) {
  const offset = index * 4;
  return (
    Math.abs(data[offset] - red) <= TOLERANCE &&
    Math.abs(data[offset + 1] - green) <= TOLERANCE &&
    Math.abs(data[offset + 2] - blue) <= TOLERANCE
  );
}

export function clearLightBackdrop(image: ImageData) {
  const { data, width, height } = image;
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];

  for (const start of corners) {
    if (start < 0 || seen[start]) continue;
    const origin = start * 4;
    if (data[origin + 3] < 16) continue;
    if (!isLight(data[origin], data[origin + 1], data[origin + 2])) continue;
    const red = data[origin];
    const green = data[origin + 1];
    const blue = data[origin + 2];
    stack.push(start);
    seen[start] = 1;

    while (stack.length > 0) {
      const current = stack.pop() as number;
      data[current * 4 + 3] = 0;
      const x = current % width;
      const y = (current / width) | 0;
      const neighbors = [
        x > 0 ? current - 1 : -1,
        x < width - 1 ? current + 1 : -1,
        y > 0 ? current - width : -1,
        y < height - 1 ? current + width : -1,
      ];
      for (const next of neighbors) {
        if (next < 0 || seen[next] || !matches(data, next, red, green, blue)) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
  }

  return image;
}

export async function removeLightBackground(file: File) {
  const bitmap = await createImageBitmap(file);
  const maxEdge = 1400;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not read that image.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const pixels = context.getImageData(0, 0, width, height);
  context.putImageData(clearLightBackdrop(pixels), 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Could not process that image."))), "image/png");
  });
  return URL.createObjectURL(blob);
}
