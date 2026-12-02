function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

/**
 * Keeps the demo face. Masks the crown and paints the top of the reference photo there.
 * `shift` moves the crop so Regenerate can try another part of the reference.
 */
export async function paintHairBlend(
  canvas: HTMLCanvasElement,
  headUrl: string,
  hairUrl: string | null,
  shift = 0
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const head = await loadImage(headUrl);
  const side = Math.min(head.width, head.height);
  const sx = (head.width - side) / 2;
  const sy = Math.max(0, head.height * 0.04);
  ctx.drawImage(head, sx, sy, side, Math.min(side * 1.2, head.height - sy), 0, 0, w, h);
  if (!hairUrl) return;

  const hair = await loadImage(hairUrl);
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const lctx = layer.getContext('2d');
  if (!lctx) return;
  const srcY = Math.max(0, hair.height * Math.min(0.2, shift));
  const srcH = Math.max(8, hair.height * 0.48);
  lctx.drawImage(hair, 0, srcY, hair.width, srcH, w * 0.04, 0, w * 0.92, h * 0.46);

  lctx.globalCompositeOperation = 'destination-in';
  const fade = lctx.createLinearGradient(0, h * 0.02, 0, h * 0.46);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.58, 'rgba(0,0,0,0.95)');
  fade.addColorStop(0.84, 'rgba(0,0,0,0.4)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = fade;
  lctx.fillRect(0, 0, w, h);
  const mask = lctx.createRadialGradient(w / 2, h * 0.14, w * 0.1, w / 2, h * 0.16, w * 0.5);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.72, 'rgba(0,0,0,0.92)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = mask;
  lctx.fillRect(0, 0, w, h);

  ctx.drawImage(layer, 0, 0);
}
