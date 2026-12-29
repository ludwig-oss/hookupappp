import type { WrappedStats } from '../../api/wrapped';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderWrappedShareCard(stats: WrappedStats): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const gradient = ctx.createLinearGradient(0, 0, 1080, 1920);
  gradient.addColorStop(0, '#2a0a1e');
  gradient.addColorStop(0.45, '#7a1848');
  gradient.addColorStop(1, '#1a0a28');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1920);

  ctx.fillStyle = 'rgba(255, 182, 193, 0.18)';
  ctx.beginPath();
  ctx.arc(180, 220, 160, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(920, 1680, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffb3c6';
  ctx.font = '700 42px Orbitron, Segoe UI, sans-serif';
  ctx.fillText('HOOK UP WRAPPED', 90, 180);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 64px Orbitron, Segoe UI, sans-serif';
  wrapText(ctx, stats.label, 90, 280, 900, 74);

  ctx.font = '900 120px Segoe UI Emoji, Apple Color Emoji, sans-serif';
  ctx.fillText(stats.persona.emoji, 90, 520);

  ctx.fillStyle = '#ffe0ea';
  ctx.font = '700 72px Orbitron, Segoe UI, sans-serif';
  wrapText(ctx, stats.persona.name, 90, 640, 900, 84);

  ctx.fillStyle = '#f8d7e3';
  ctx.font = '400 36px Segoe UI, sans-serif';
  wrapText(ctx, stats.persona.tagline, 90, 760, 900, 48);

  const cards = [
    { label: 'Profiles', value: String(stats.profiles.viewed) },
    { label: 'Matches', value: String(stats.matches.total) },
    { label: 'Messages', value: String(stats.messaging.sent + stats.messaging.received) },
    { label: 'Selectivity', value: `${stats.profiles.selectivityPercent}%` },
  ];

  cards.forEach((card, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 90 + col * 460;
    const y = 980 + row * 240;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, y, 420, 200, 28);
    ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.font = '600 32px Orbitron, Segoe UI, sans-serif';
    ctx.fillText(card.label.toUpperCase(), x + 32, y + 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 72px Orbitron, Segoe UI, sans-serif';
    ctx.fillText(card.value, x + 32, y + 150);
  });

  ctx.fillStyle = '#ffb3c6';
  ctx.font = '500 30px Segoe UI, sans-serif';
  ctx.fillText('Private chats and match names stay off this card.', 90, 1780);
  ctx.fillText('hookupapp.dev', 90, 1840);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('Could not create share card'));
      else resolve(blob);
    }, 'image/png');
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export async function shareOrDownloadCard(stats: WrappedStats): Promise<'shared' | 'downloaded'> {
  const blob = await renderWrappedShareCard(stats);
  const file = new File([blob], `hookup-wrapped-${stats.periodKey}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    await nav.share({
      files: [file],
      title: `${stats.label} Wrapped`,
      text: `${stats.persona.name} — ${stats.share.lines[0]}`,
    });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
  return 'downloaded';
}
