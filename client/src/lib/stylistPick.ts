export type StylistPiece = { title: string; slot: 'top' | 'bottom' | 'shoes' | 'dress' };

export type StylistRead = {
  outfit: number;
  shoes: number;
  line: string;
  shoeLine: string;
};

const LOUD = /snake|velvet|sequin|metallic|plaid|pinstripe|feather|corset|fuchsia|yellow|leopard|print|jacquard|crystal|harness/;
const VOLUME = /oversized|bomber|coat|wide|cargo|peplum|puffer|flare|bootcut/;
const SLIM = /pencil|column|slim|skinny|straight|slip|crewneck|shirt|tee|corset/;
const DRESSED = /blazer|coat|loafer|heel|stiletto|court|tuxedo|trouser|silk|cashmere|wool|ballet/;
const STREET = /sneaker|hoodie|cargo|bomber|jean|boot|harness|denim/;
const HEEL = /heel|stiletto|court|pump/;
const BOOT = /boot/;
const SNEAKER = /sneaker|runner|trainer/;
const LOAFER = /loafer|ballet|flat/;

const COLOR_WORDS = [
  'black',
  'white',
  'navy',
  'grey',
  'gray',
  'brown',
  'beige',
  'camel',
  'olive',
  'burgundy',
  'red',
  'blue',
  'green',
  'pink',
  'yellow',
  'cream',
  'nude',
  'indigo',
  'teal',
  'plum',
  'fuchsia',
  'seafoam',
  'chocolate',
  'pale',
];

const NEUTRALS = new Set(['black', 'white', 'navy', 'grey', 'gray', 'brown', 'beige', 'camel', 'cream', 'nude', 'chocolate', 'pale']);

function colorsOf(title: string) {
  const text = title.toLowerCase();
  return COLOR_WORDS.filter((word) => text.includes(word));
}

function clamp(n: number) {
  return Math.max(12, Math.min(96, Math.round(n)));
}

/**
 * The edit a stylist uses on a musician or a red-carpet client:
 * one signature piece, the volume balanced, and the shoe as the last word.
 */
export function readOutfit(pieces: StylistPiece[]): StylistRead {
  const titles = pieces.map((piece) => piece.title || '');
  const all = titles.join(' ').toLowerCase();
  const shoe = pieces.find((piece) => piece.slot === 'shoes')?.title || '';
  const shoeText = shoe.toLowerCase();
  const body = pieces.filter((piece) => piece.slot !== 'shoes');
  const loudCount = body.filter((piece) => LOUD.test(piece.title.toLowerCase())).length + (LOUD.test(shoeText) ? 1 : 0);
  const top = pieces.find((piece) => piece.slot === 'top' || piece.slot === 'dress');
  const bottom = pieces.find((piece) => piece.slot === 'bottom');
  const topText = (top?.title || '').toLowerCase();
  const bottomText = (bottom?.title || '').toLowerCase();
  const volumeTop = VOLUME.test(topText);
  const volumeBottom = VOLUME.test(bottomText);
  const slimBottom = SLIM.test(bottomText) || !bottom;
  const dressed = DRESSED.test(all);
  const street = STREET.test(all);

  const palette = new Set<string>();
  titles.forEach((title) => colorsOf(title).forEach((color) => palette.add(color === 'gray' ? 'grey' : color)));
  const shoeColors = colorsOf(shoe).map((color) => (color === 'gray' ? 'grey' : color));
  const echoed = shoeColors.some((color) => titles.some((title) => title !== shoe && title.toLowerCase().includes(color)));
  const shoeNeutral = shoeColors.length === 0 || shoeColors.every((color) => NEUTRALS.has(color));
  const lookNeutral = [...palette].every((color) => NEUTRALS.has(color));

  let shoes = 58;
  const shoeDressed = HEEL.test(shoeText) || LOAFER.test(shoeText);
  const shoeStreet = BOOT.test(shoeText) || SNEAKER.test(shoeText);
  if (dressed && shoeDressed) shoes += 18;
  else if (street && shoeStreet && !HEEL.test(shoeText)) shoes += 14;
  else if (dressed && SNEAKER.test(shoeText)) shoes -= 22;
  else if (street && HEEL.test(shoeText) && !/dress|skirt|corset|blazer/.test(all)) shoes -= 8;
  if (echoed) shoes += 14;
  else if (shoeNeutral && lookNeutral) shoes += 8;
  else if (shoeColors.length && !echoed && !shoeNeutral) shoes -= 6;
  if (BOOT.test(shoeText) && (volumeTop || /skirt|jean|trouser|pant/.test(bottomText))) shoes += 6;
  if (HEEL.test(shoeText) && /dress|skirt|corset/.test(all)) shoes += 8;
  if (SNEAKER.test(shoeText) && volumeTop && slimBottom) shoes += 4;
  shoes = clamp(shoes);

  let outfit = 56;
  if (loudCount === 1) outfit += 16;
  else if (loudCount === 0) outfit += 6;
  else outfit -= 12;
  if (volumeTop && slimBottom) outfit += 10;
  else if (volumeTop && volumeBottom) outfit -= 8;
  else outfit += 4;
  if (palette.size > 0 && palette.size <= 2) outfit += 8;
  else if (palette.size >= 4) outfit -= 10;
  outfit = clamp(outfit * 0.72 + shoes * 0.28);

  let line = 'Clean edit. One point of view, and the shoe agrees with it.';
  if (loudCount > 1) line = 'Two pieces are shouting. A stylist lets one of them lead and quiets the rest.';
  else if (loudCount === 1 && shoes >= 78) line = 'One signature, the rest edited back. That is the look I would send out.';
  else if (shoes < 48) line = 'The clothes have a point of view. These shoes do not close it.';
  else if (volumeTop && slimBottom) line = 'Volume on top, quiet underneath. The proportion reads from across a room.';

  let shoeLine = 'These shoes hold the outfit.';
  if (shoes >= 80) shoeLine = 'Best shoe for this look. They finish the silhouette.';
  else if (shoes < 50) shoeLine = 'These shoes fight the outfit. Another pair would score higher.';

  return { outfit, shoes, line, shoeLine };
}
