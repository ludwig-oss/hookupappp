const TOLERANCE = 35;

function luminance(red: number, green: number, blue: number) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function smooth(amount: number) {
  const t = Math.min(1, Math.max(0, amount));
  return t * t * (3 - 2 * t);
}

export function clearLightBackdrop(image: ImageData) {
  const { data, width, height } = image;
  const keys: { red: number; green: number; blue: number }[] = [];
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];

  for (const index of corners) {
    if (index < 0) continue;
    const offset = index * 4;
    if (data[offset + 3] < 16) continue;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    if (luminance(red, green, blue) < 175) continue;
    keys.push({ red, green, blue });
  }

  if (keys.length === 0) return image;

  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    const alpha = data[offset + 3];
    if (alpha < 8) continue;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    if (luminance(red, green, blue) < 175) continue;

    let nearest = TOLERANCE;
    for (const key of keys) {
      const distance = Math.max(Math.abs(red - key.red), Math.abs(green - key.green), Math.abs(blue - key.blue));
      if (distance < nearest) nearest = distance;
    }
    if (nearest >= TOLERANCE) continue;
    data[offset + 3] = Math.round(alpha * smooth(nearest / TOLERANCE));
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
